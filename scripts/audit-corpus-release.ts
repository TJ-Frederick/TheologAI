/** Both-era corpus acceptance against a frozen local source and the canonical MCP contracts. */
import Database from 'better-sqlite3';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client, StreamableHTTPClientTransport, SdkError, SdkErrorCode } from '@modelcontextprotocol/client';
import { assertLanguageReleaseSuccess, assertLanguageReleaseError, type LanguageReleaseFixture } from './original-language-study-release.js';
import { captureMcpTransportSnapshot, assertMcpTransportContract, fingerprintMcpTransportSnapshot } from '../test/helpers/mcpTransportContract.js';
import { escapeFrozenEditionSectionContentForMarkdown } from '../src/kernel/editionProvenanceFoundation.js';
import {createHash} from 'node:crypto';
import { hostedCorpusProfile } from './hosted-corpus-profile.mjs';

export function versionNegotiationFor(protocolVersion: '2025-11-25' | '2026-07-28') {
  return protocolVersion === '2025-11-25'
    ? { versionNegotiation: { mode: 'legacy' as const } }
    : { versionNegotiation: { mode: { pin: protocolVersion } } };
}

const sha=(v:string|Buffer)=>createHash('sha256').update(v).digest('hex');
const hash=(v:unknown)=>sha(JSON.stringify(v));
export const CORPUS_LIVE_FAILURE_CATEGORIES=['timeout','aborted','guard','network','http_status','response_size','response_read','transport_budget','protocol','tool_error','assertion','cleanup','unknown','diagnostic_boundary'] as const;
type FailureCategory=typeof CORPUS_LIVE_FAILURE_CATEGORIES[number];
type FailureStage='initialize'|'contract'|'probe'|'assertion'|'parity'|'cleanup';
class AuditFault extends Error {constructor(readonly category:FailureCategory,readonly reason:string=category){super('Corpus live audit failed');}}
function check(v:unknown,message:string):asserts v {if(!v)throw new AuditFault(message==='live_http_time_budget'?'transport_budget':'assertion',message);}
// Both local Workerd and the protected HTTP jobs pass through this same dispatch boundary.
export function releaseReadFetch(endpoint: string, mode: 'corpus' | 'application', send: typeof fetch): typeof fetch {
    const methods = new Set(['server/discover', 'initialize', 'notifications/initialized', 'tools/list',
        'resources/read', 'tools/call', ...(mode === 'corpus' ? ['prompts/list','prompts/get','resources/list','resources/templates/list'] : [])]);
    const tools = new Set(mode === 'corpus'
        ? ['classic_text_lookup', 'primary_source_search', 'historical_hierarchy_lookup', 'original_language_study']
        : ['bible_verse_morphology','primary_source_search']);
    return async (input, init) => {
        const url = input instanceof Request ? input.url : String(input);
        const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
        const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
        if (url !== endpoint || headers.has('authorization') || headers.has('cookie') || headers.has('proxy-authorization')) {
            throw new AuditFault('guard', 'mcp_request_scope');
        }
        if (method === 'POST') {
            let rpc;
            try { rpc = JSON.parse(typeof init?.body === 'string' ? init.body : ''); } catch { /* refuse below */ }
            if (rpc?.jsonrpc !== '2.0' || !methods.has(rpc.method) || (rpc.method === 'tools/call' && !tools.has(rpc.params?.name))) {
                throw new AuditFault('guard', 'mcp_read_method');
            }
        } else if (method !== 'GET') {
            throw new AuditFault('guard', 'mcp_http_method');
        }
        return send(input, {...init, redirect: 'error'});
    };
}

const categoryForStage=(stage:FailureStage):FailureCategory=>stage==='initialize'||stage==='probe'||stage==='contract'?'protocol':stage==='assertion'||stage==='parity'?'assertion':'unknown';
const sdkErrorCodeFor=(error:unknown):string|null=>error instanceof SdkError?Object.entries(SdkErrorCode).find(([name,value])=>value===error.code&&/^[A-Za-z][A-Za-z0-9]{0,80}$/.test(name))?.[0]??null:null;
const trustedId=(id:string)=>/^[A-Za-z0-9:._-]{1,200}$/.test(id)?id:'unavailable';

/** Correlation only: these headers do not establish which component generated a response. */
function httpEvidence(response:Response){
 const ray=response.headers.get('cf-ray'),retry=response.headers.get('retry-after');
 const media=response.headers.get('content-type')?.split(';',1)[0].trim().toLowerCase();
 return {cfRay:ray&&/^[a-f0-9]{16}(?:-[A-Z]{3})?$/.test(ray)?ray:null,cloudflareServer:response.headers.get('server')?.toLowerCase()==='cloudflare',contentType:['application/json','text/html','text/plain','text/event-stream'].includes(media??'')?media:null,retryAfterSeconds:retry&&/^\d{1,5}$/.test(retry)&&Number(retry)<=86400?Number(retry):null};
}
type HttpErrorEvidence = {
    outcome: 'complete' | 'prefix_limit' | 'byte_limit' | 'timeout' | 'aborted' | 'read_error';
    observedBytes: number;
    capturedBytes: number;
    complete: boolean;
    sha256: string;
    digestScope: 'body' | 'prefix';
    envelope: 'empty' | 'jsonrpc_error' | 'jsonrpc_result' | 'api_errors' | 'json_error' | 'other_json' | 'non_json' | null;
    codes: number[];
    rpcIdMatches: boolean | null;
};

/** Same-response evidence only. Provider prose and extra fields never leave this function. */
async function readHttpErrorEvidence(
    response: Response,
    signal: AbortSignal,
    requestId: string | number | null,
    onChunk: (bytes: number, eof: boolean) => boolean,
): Promise<HttpErrorEvidence> {
    const captured: Uint8Array[] = [];
    let capturedBytes = 0, observedBytes = 0, complete = false;
    let outcome: HttpErrorEvidence['outcome'] = 'complete';
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let abort = () => {};
    let stoppedAs: 'timeout' | 'aborted' | undefined;
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    try {
        reader = response.body?.getReader();
        if (!reader) complete = true;
        else if (signal.aborted) outcome = 'aborted';
        else {
            const stopped = new Promise<never>((_resolve, reject) => {
                abort = () => { stoppedAs = 'aborted'; reject(new Error('Evidence read stopped')); };
                signal.addEventListener('abort', abort, { once: true });
                timeout = setTimeout(() => { stoppedAs = 'timeout'; reject(new Error('Evidence read stopped')); }, 1000);
            });
            while (capturedBytes < 8192) {
                const part = await Promise.race([reader.read(), stopped]);
                if (part.done) { complete = true; onChunk(0, true); break; }
                observedBytes += part.value.byteLength;
                // Copy the prefix; do not retain a large incoming chunk's backing buffer.
                const prefix = new Uint8Array(part.value.subarray(0, 8192 - capturedBytes));
                captured.push(prefix);
                capturedBytes += prefix.byteLength;
                if (!onChunk(part.value.byteLength, false)) { outcome = 'byte_limit'; break; }
                if (capturedBytes === 8192) { outcome = 'prefix_limit'; break; }
            }
        }
    } catch {
        outcome = stoppedAs ?? 'read_error';
    } finally {
        clearTimeout(timeout);
        signal.removeEventListener('abort', abort);
        try { reader?.cancel().catch(() => {}); reader?.releaseLock(); } catch {}
    }

    const sample = Buffer.concat(captured);
    const codes: number[] = [];
    let envelope: HttpErrorEvidence['envelope'] = null;
    let rpcIdMatches: boolean | null = null;
    const code = (value: unknown) => {
        if (typeof value === 'number' && Number.isSafeInteger(value)
            && Math.abs(value) <= 999999 && codes.length < 8 && !codes.includes(value)) codes.push(value);
    };
    // A prefix may split UTF-8 or JSON. Classify only a complete bounded body.
    if (complete) {
        if (!sample.length) envelope = 'empty';
        else try {
            const value = JSON.parse(sample.toString('utf8'));
            if (!value || typeof value !== 'object' || Array.isArray(value)) envelope = 'other_json';
            else if (value.jsonrpc === '2.0' && value.error && typeof value.error === 'object') {
                envelope = 'jsonrpc_error';
                code(value.error.code);
                rpcIdMatches = requestId === null ? null : value.id === requestId;
            } else if (value.jsonrpc === '2.0' && Object.hasOwn(value, 'result')) {
                envelope = 'jsonrpc_result';
                rpcIdMatches = requestId === null ? null : value.id === requestId;
            } else if (Array.isArray(value.errors)) {
                envelope = 'api_errors';
                for (const error of value.errors.slice(0, 8)) code(error?.code);
            } else if (value.error !== undefined) {
                envelope = 'json_error';
                code(value.error?.code);
                code(value.code);
            } else envelope = 'other_json';
        } catch { envelope = 'non_json'; }
    }
    return { outcome, observedBytes, capturedBytes, complete, sha256: sha(sample),
        digestScope: complete ? 'body' : 'prefix', envelope, codes, rpcIdMatches };
}

export type CorpusRequestPacer=(signal:AbortSignal,guard:()=>void,dispatch:()=>Promise<Response>)=>Promise<Response>;
/** Serialize admission, not response bodies. Start spacing is measured after actual dispatch. */
export function createCorpusRequestPacer():CorpusRequestPacer{
 let nextStart=0,queue=Promise.resolve();
 return(signal,guard,dispatch)=>{
  const admission=queue.then(async()=>{
   const inspect=()=>{guard();signal.throwIfAborted();};inspect();
   while(Date.now()<nextStart){
    await new Promise<void>((resolve,reject)=>{
     const finish=()=>{signal.removeEventListener('abort',abort);resolve();};
     const timer=setTimeout(finish,nextStart-Date.now());
     const abort=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);reject(signal.reason);};
     signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
    });inspect();
   }
   inspect();const response=dispatch();nextStart=Date.now()+650;return{response};
  });
  queue=admission.then(()=>{},()=>{});return admission.then(({response})=>response);
 };
}

export async function auditCorpusRelease(options: {
    role: 'preview' | 'production';
    endpoint: string;
    serverVersion: string;
    databasePath: string;
    root: string;
    fetch: typeof fetch;
    guard?:()=>void;
    pace?:CorpusRequestPacer;
    diagnosticStopAfterProbe?:'search:calvin-institutes';
    profile?: typeof hostedCorpusProfile;
}) {
    const root = options.root;
    const parsed = new URL(options.endpoint);
    check(parsed.protocol === 'https:' && !parsed.username && !parsed.password && !parsed.search && !parsed.hash, 'unsafe_endpoint');
    const started = Date.now();
    const focused = options.profile === hostedCorpusProfile;
    const exchangeLimit = focused ? 24 : 200;
    const durationLimit = focused ? 120_000 : 600_000;
    const pace=options.pace??createCorpusRequestPacer();
    let aggregateBytes = 0;
    const checks: {
        role: string;
        era: string;
        id: string;
        passed: boolean;
        responseSha256: string;
    }[] = [], summaries: unknown[] = [], fingerprints: unknown[] = [];
    let halted=false,terminalEvidence:Promise<void>|undefined;
    let current = 'initialize', role = '', era = '';
    // EOF records an actual reader EOF; a null body has finishedMs with eof=false.
    // Timings share the existing HTTP deadline start, including admission spacing.
    type ResponseBodyObservation={bytes:number;eof:boolean;readError:boolean;deadlineFired:boolean;headersMs:number|null;firstByteMs:number|null;finishedMs:number|null};
    type HttpObservation={era:string;probeId:string;httpMethod:string;rpcMethod:string|null;requestId:string|number|null;status:number|null;evidence:ReturnType<typeof httpEvidence>|null;httpErrorResponse?:HttpErrorEvidence;responseBody:ResponseBodyObservation};
    type RequestFailure=HttpObservation&{category:FailureCategory;reason:string;sdkErrorCode?:string|null};
    let failedRequest:RequestFailure|undefined,secondaryHttpFailure:RequestFailure|undefined;
    let originatingFailure:(RequestFailure&{sdkErrorCode:string|null;stage:FailureStage})|undefined;
    let stage:FailureStage='initialize',failureReason:string|undefined,lastHttpEvidence:ReturnType<typeof httpEvidence>|null=null,httpObservationProbe:string|null=null,failure:FailureCategory|undefined,cleanupFailed=false,totalExchanges=0,eraExchanges=0,lastHttpStatus:number|null=null;
    const manifestBytes = readFileSync(join(root, 'data/data-manifest.json'));
    const expectedCatalogSize = JSON.parse(manifestBytes.toString('utf8')).expectedCounts.documents;
    const databaseSha256=sha(readFileSync(options.databasePath)),manifestSha256=sha(manifestBytes);
    const core = JSON.parse(readFileSync(join(root, 'test/fixtures/historical-core-preview-audit.json'), 'utf8'));
    const spine = JSON.parse(readFileSync(join(root, 'test/fixtures/historical-spine-preview-audit.json'), 'utf8'));
    const language = JSON.parse(readFileSync(join(root, 'test/fixtures/original-language-study-v3-release.json'), 'utf8')) as LanguageReleaseFixture;
    const db = new Database(options.databasePath, { readonly: true, fileMustExist: true });
    const norton = (db.prepare("SELECT d.document_id,d.section_key FROM historical_section_identities d WHERE d.document_id LIKE '%norton%' OR d.document_id='calvin-institutes-of-the-christian-religion' ORDER BY source_ordinal LIMIT 1").get() as any);
    const aquinas = (db.prepare('SELECT public_slug,hierarchy_id FROM historical_hierarchy_publications').get() as any);
    const nodes = db.prepare("SELECT node_key FROM historical_edition_hierarchy_nodes WHERE node_kind='article' AND node_key LIKE ? ORDER BY flat_ordinal LIMIT 1");
    const directNodes = ['prima.', 'prima-secundae.', 'secunda-secundae.', 'tertia.'].map(p => (nodes.get('article:' + p + '%') as any)?.node_key);
    if (!norton || directNodes.some(n => !n))
        throw Error('Corpus probe identity unavailable ' + JSON.stringify({ norton, directNodes }));
    function validateResource(value: any) {
        if (!value?.contents)
            return;
        for (const item of value.contents) {
            if (typeof item.uri !== 'string' || typeof item.text !== 'string')
                throw new AuditFault('assertion','resource_shape');
            const section = /^theologai:\/\/documents\/([^#]+)#section-(.+)$/.exec(item.uri);
            if (section) {
                const row = db.prepare('SELECT s.content FROM historical_section_identities i JOIN document_sections s ON s.id=i.document_section_id WHERE i.document_id=? AND i.section_key=?').get(section[1], section[2]) as {
                    content: string;
                } | undefined;
                check(row, 'resource_section_missing');
                check(item.text.includes(escapeFrozenEditionSectionContentForMarkdown(row.content)) || item.text.includes(row.content), 'resource_body_mismatch');
            }
            const node = /^theologai:\/\/documents\/([^#]+)#node-(.+)$/.exec(item.uri);
            if (node) {
                const row = db.prepare('SELECT b.content FROM historical_hierarchy_publications p JOIN historical_edition_hierarchy_nodes n ON n.hierarchy_id=p.hierarchy_id JOIN historical_edition_hierarchy_bodies b ON b.hierarchy_id=n.hierarchy_id AND b.body_key=n.body_key WHERE p.public_slug=? AND n.node_key=?').get(node[1], node[2]) as {
                    content: string;
                } | undefined;
                check(row && item.text.includes(row.content), 'hierarchy_body_mismatch');
            }
        }
    }
    try {
        for (const preview of [options.role === 'preview']) {
            role = preview ? 'preview' : 'production';
            const fetchImpl = options.fetch;
            for (const protocol of ['2025-11-25', '2026-07-28'] as const) {
                era = protocol;
                let exchanges = 0;eraExchanges=0;
                const contractResponses=new Map<string,{status:number;evidence:ReturnType<typeof httpEvidence>}>();
                const requestObservations=new Map<string,HttpObservation>();
                const localFetch = async (input: any, init?: any) => {
                    let requestProbe=current,requestStatus:number|null=null,requestEvidence:ReturnType<typeof httpEvidence>|null=null;
                    const httpMethod=init?.method===undefined?'GET':['GET','POST','DELETE'].includes(init.method)?init.method:'other';let rpcMethod:string|null=null,requestId:string|number|null=null;
                    if(typeof init?.body==='string'){try{const rpc=JSON.parse(init.body);rpcMethod=typeof rpc.method==='string'&&/^[A-Za-z][A-Za-z0-9/_-]{0,80}$/.test(rpc.method)?rpc.method:null;requestId=typeof rpc.id==='number'&&Number.isSafeInteger(rpc.id)||typeof rpc.id==='string'&&/^[A-Za-z0-9._:-]{1,80}$/.test(rpc.id)?rpc.id:null;if(stage==='contract'){const id=({'tools/list':'contract:tools-list','prompts/list':'contract:prompts-list','resources/list':'contract:resources-list','resources/templates/list':'contract:resource-templates-list'} as Record<string,string>)[rpc.method];if(id)requestProbe=id;}}catch{}}
                    // Initialized notifications are awaited by connect(); cancellation and GET streams are not the active RPC.
                    const awaited=httpMethod!=='GET'&&rpcMethod!=='notifications/cancelled';
                    const observation:HttpObservation={era:protocol,probeId:requestProbe,httpMethod,rpcMethod,requestId,status:null,evidence:null,responseBody:{bytes:0,eof:false,readError:false,deadlineFired:false,headersMs:null,firstByteMs:null,finishedMs:null}};
                    if(awaited)requestObservations.set(requestProbe,observation);
                    try{
                    try{options.guard?.();}catch{throw new AuditFault('guard');}
                    check(exchanges < exchangeLimit && Date.now() - started <= durationLimit, 'live_http_time_budget');
                    const url = String(input instanceof Request ? input.url : input);
                    check(url === options.endpoint, 'unexpected_endpoint');
                    const requestStarted=Date.now();const controller = new AbortController(), timer = setTimeout(() => {observation.responseBody.deadlineFired=true;controller.abort();}, 30000);
                    try {
                        const signal=init?.signal?AbortSignal.any([init.signal,controller.signal]):controller.signal;
                        const dispatchGuard=()=>{check(exchanges<exchangeLimit,'live_http_time_budget');if(halted)throw new AuditFault('aborted','transport_stopped');try{options.guard?.();}catch{throw new AuditFault('guard');}check(Date.now()-started<=durationLimit,'live_http_time_budget');if(controller.signal.aborted)throw new AuditFault('timeout');if(init?.signal?.aborted)throw new AuditFault('aborted');};
                        let response:Response;
                        try{response=await pace(signal,dispatchGuard,()=>{dispatchGuard();exchanges++;totalExchanges++;eraExchanges=exchanges;return fetchImpl(input,{...init,headers:{...Object.fromEntries(new Headers(init?.headers)),'user-agent':`TheologAI-Corpus-${role}-Audit/1.0`},redirect:'error',signal});});}catch(error){if(error instanceof AuditFault)throw error;throw new AuditFault(controller.signal.aborted?'timeout':init?.signal?.aborted?'aborted':'network');}
                        observation.responseBody.headersMs=Date.now()-requestStarted;requestStatus=response.status;requestEvidence=httpEvidence(response);observation.status=requestStatus;observation.evidence=requestEvidence;if(awaited){if(requestProbe.startsWith('contract:'))contractResponses.set(requestProbe,{status:requestStatus,evidence:requestEvidence});lastHttpStatus=requestStatus;lastHttpEvidence=requestEvidence;httpObservationProbe=requestProbe;}
                        if(response.redirected){halted=true;throw new AuditFault('http_status');}
                        if(response.status===429||response.status>=500){
                            halted=true;
                            const known:RequestFailure={...observation,status:requestStatus,evidence:requestEvidence,category:'http_status',reason:'http_status',sdkErrorCode:null};if(awaited)failedRequest??=known;else secondaryHttpFailure??=known;
                            let settle!:()=>void;const evidenceDone=new Promise<void>(resolve=>{settle=resolve;});terminalEvidence??=evidenceDone;
                            try{
                            const signal=init?.signal?AbortSignal.any([init.signal,controller.signal]):controller.signal;
                            observation.httpErrorResponse=await readHttpErrorEvidence(response,signal,requestId,(bytes,eof)=>{if(bytes&&observation.responseBody.firstByteMs===null)observation.responseBody.firstByteMs=Date.now()-requestStarted;observation.responseBody.bytes+=bytes;aggregateBytes+=bytes;observation.responseBody.eof=eof;return observation.responseBody.bytes<=256*1024&&aggregateBytes<=16*1024*1024;});
                            observation.responseBody.readError=observation.httpErrorResponse.outcome==='read_error';known.httpErrorResponse=observation.httpErrorResponse;
                            }finally{settle();}
                            throw new AuditFault('http_status');
                        }
                        if (!response.body)
                            return response;
                        const reader = response.body.getReader(), chunks: Uint8Array[] = [];
                        let bytes = 0;
                        for (;;) {
                            let next:ReadableStreamReadResult<Uint8Array>;try{next=await reader.read();}catch{observation.responseBody.readError=true;throw new AuditFault(controller.signal.aborted?'timeout':init?.signal?.aborted?'aborted':'response_read');}
                            if (next.done){observation.responseBody.eof=true;break;}
                            if(observation.responseBody.firstByteMs===null)observation.responseBody.firstByteMs=Date.now()-requestStarted;observation.responseBody.bytes+=next.value.byteLength;
                            bytes += next.value.byteLength;
                            aggregateBytes += next.value.byteLength;
                            if (bytes > 256 * 1024 || aggregateBytes > 16 * 1024 * 1024) {
                                try{await reader.cancel();}catch{}
                                throw new AuditFault('response_size');
                            }
                            chunks.push(next.value);
                        }
                        return new Response(Buffer.concat(chunks), { status: response.status, headers: response.headers });
                    }
                    finally {
                        observation.responseBody.finishedMs=Date.now()-requestStarted;clearTimeout(timer);
                    }
                    }catch(error){if(awaited||!(error instanceof AuditFault&&error.category==='aborted'))halted=true;const failure={...observation,status:requestStatus,evidence:requestEvidence,sdkErrorCode:null,category:error instanceof AuditFault?error.category:'protocol' as const,reason:error instanceof AuditFault?error.reason:'protocol'};if(awaited)failedRequest??=failure;else secondaryHttpFailure??=failure;throw error;}
                };
                const client = new Client({ name: 'local-corpus-feasibility', version: '1' }, versionNegotiationFor(protocol));
                async function contractOperation<T>(id:string,action:()=>Promise<T>):Promise<T>{
                    try{return await action();}catch(error){const response=contractResponses.get(id);const sdkErrorCode=sdkErrorCodeFor(error);const category=error instanceof AuditFault?error.category:sdkErrorCode==='RequestTimeout'?'timeout':response&&response.status>=400?'http_status':'protocol';failedRequest??={...(requestObservations.get(id)??{era:protocol,probeId:id,httpMethod:'POST',rpcMethod:null,requestId:null,responseBody:{bytes:0,eof:false,readError:false,deadlineFired:false,headersMs:null,firstByteMs:null,finishedMs:null}}),status:response?.status??null,evidence:response?.evidence??null,category,reason:error instanceof AuditFault?error.reason:sdkErrorCode==='RequestTimeout'?'sdk_request_timeout':category,sdkErrorCode};throw error;}
                }
                const contractClient={getServerVersion:()=>client.getServerVersion(),getServerCapabilities:()=>client.getServerCapabilities(),listTools:()=>contractOperation('contract:tools-list',()=>client.listTools()),listPrompts:()=>contractOperation('contract:prompts-list',()=>client.listPrompts()),listResourceTemplates:()=>contractOperation('contract:resource-templates-list',()=>client.listResourceTemplates()),listResources:()=>contractOperation('contract:resources-list',()=>client.listResources())};
                const probe = async (id: string, action: () => Promise<any>, allowError = false) => { current = id;stage='probe';failedRequest=undefined;lastHttpStatus=null;lastHttpEvidence=null;httpObservationProbe=null;
                    const value = await action();stage='assertion';
                    if (value?.isError && !allowError)
                        throw new AuditFault('tool_error','unexpected_tool_error');
                    validateResource(value);
                    checks.push({ role, era, id, passed: true, responseSha256: sha(JSON.stringify(value)) });
                    if(options.diagnosticStopAfterProbe===id){stage='probe';throw new AuditFault('diagnostic_boundary','fixed_prefix_boundary');}
                    return value;
                };
                const uris = (v: unknown): string[] => v && typeof v === 'object'
                    ? Object.entries(v).flatMap(([key, value]) => key === 'uri' && typeof value === 'string' ? [value] : uris(value))
                    : [];
                let eraFailed=false;
                try {
                    current = 'initialize';stage='initialize';failedRequest=undefined;lastHttpStatus=null;lastHttpEvidence=null;httpObservationProbe=null;
                    await client.connect(new StreamableHTTPClientTransport(new URL(options.endpoint), { fetch: localFetch as any }));
                    current='contract';stage='contract';
                    const snapshot = await captureMcpTransportSnapshot(contractClient);
                    current='contract';stage='contract';lastHttpStatus=null;lastHttpEvidence=null;httpObservationProbe=null;
                    try{await assertMcpTransportContract(snapshot, { contractVersion: preview ? '7' : '6', logging: false });}catch{throw new AuditFault('assertion','mcp_contract_mismatch');}
                    check(client.getNegotiatedProtocolVersion() === protocol, 'protocol_version_mismatch');
                    check(snapshot.server.version === options.serverVersion, 'server_version_mismatch');
                    fingerprints.push(await fingerprintMcpTransportSnapshot(snapshot));
                    if (focused) {
                        await focusedChecks();
                    } else {
                        await fullChecks();
                    }
                    summaries.push({ role, era, httpExchanges: exchanges, checks: checks.filter(x => x.role === role && x.era === era).length });

                    async function focusedChecks() {
                        const wesley = 'wesley-standard-sermons';
                        const hooker = 'hooker-laws-of-ecclesiastical-polity-book-1';
                        const wesleyFixture = core.probes.find((item: {workId: string}) => item.workId === wesley);
                        const hookerFixture = spine.probes.find((item: {workId: string}) => item.workId === hooker);
                        check(wesleyFixture && hookerFixture, 'required_search_fixture_missing');
                        const exactBody = (id: string, uri: string) => probe(id, async () => {
                            const result = await client.readResource({ uri });
                            check(result.contents.some(item => item.uri === uri && 'text' in item), 'exact_citation_missing');
                            return result;
                        });
                        const locator = (value: unknown, prefix: string) => {
                            const uri = uris(value).find(candidate => candidate.startsWith(prefix));
                            check(uri, 'search_locator_missing');
                            return uri;
                        };
                        const search = (id: string, work: string | undefined, text: string, limit = 8) => probe(id, () =>
                            client.callTool({ name: 'primary_source_search', arguments: { queries: [{
                                id: 'scope', ...(work ? { work } : {}), text, match: 'all_terms', limit,
                                ...(preview ? { searchDepth: 'standard' } : { providers: ['local'] }),
                            }] } }));
                        const passage = async (id: string, work: string, ref: string, continuationId?: string) => {
                            const source = db.prepare(`SELECT p.source_uri AS uri, i.section_key AS sectionKey,
                                    i.source_ordinal AS sourceOrdinal, substr(d.content, p.start_character, p.characters) AS text
                                FROM historical_passages p JOIN document_sections d ON d.id = p.section_id
                                JOIN historical_section_identities i ON i.document_section_id=d.id AND i.document_id=p.work
                                WHERE p.work = ? AND p.ref = ?`).get(work, ref) as
                                {uri: string; sectionKey: string; sourceOrdinal: number; text: string} | undefined;
                            check(source && source.text.length > 0, 'source_passage_missing');
                            const points = Array.from(source.text);
                            const read = async (probeId: string, offset: number, revision?: string) => {
                                const result = await probe(probeId, () => client.callTool({name: 'classic_text_lookup',
                                    arguments: {work, ref, ...(offset ? {offset, revision} : {})}}));
                                const [hit] = result.structuredContent?.passage?.passages ?? [];
                                const end = Math.min(offset + 8192, points.length);
                                check(hit?.work === work && hit.ref === ref && hit.sourceUri === source.uri &&
                                    hit.characters === points.length && hit.offset === offset && hit.endOffset === end &&
                                    hit.text === points.slice(offset, end).join(''), 'historical_passage_mismatch');
                                return hit;
                            };
                            const first = await read(id, 0);
                            if (continuationId) {
                                const corpus = db.prepare("SELECT value FROM theologai_metadata WHERE key='corpus_manifest_sha256'").pluck().get();
                                check(typeof corpus === 'string' && points.length > 8192 && points.length <= 16384 &&
                                    first.nextOffset === 8192 && first.revision === hash([corpus, work, ref, source.uri, points.length]),
                                    'passage_revision_mismatch');
                                const last = await read(continuationId, first.nextOffset, first.revision);
                                check(last.revision === first.revision && last.nextOffset === undefined, 'passage_continuation_mismatch');
                            } else {
                                check(points.length <= 8192 && first.nextOffset === undefined, 'unexpected_continuation');
                            }
                            return source;
                        };
                        const light = 'edwards-divine-light';
                        await passage('boethius-song', 'boethius-consolation-of-philosophy', 'book-1-song-1');
                        await passage('large-catechism-creed', 'luther-large-catechism', 'creed');
                        await passage('edwards-sinners', 'edwards-sinners', 'text');
                        const flat = await passage('edwards-divine-light', light, 'doctrine-1', 'edwards-continuation');

                        // John 17:3 occurs in several works, but only once in this sermon.
                        const scripture = 'John 17:3';
                        const citations = db.prepare(`SELECT p.ref, p.source_uri AS uri, c.printed,
                                substr(substr(d.content, p.start_character, p.characters), max(0, c.position - 160) + 1, 500) AS excerpt
                            FROM historical_scripture_citations c JOIN historical_passages p ON p.id=c.passage_id
                            JOIN document_sections d ON d.id=p.section_id
                            WHERE p.work=? AND c.book=43 AND c.chapter=17 AND c.first_verse<=3 AND c.last_verse>=3`)
                            .all(light) as {ref: string; uri: string; printed: string; excerpt: string}[];
                        const [citation] = citations;
                        const filtered = await probe('filtered-citation', () => client.callTool({
                            name: 'classic_text_lookup', arguments: { scripture, work: light },
                        }));
                        const catena = filtered.structuredContent?.catena;
                        const hit = catena?.hits?.[0];
                        check(citations.length === 1 && citation && catena?.reference === scripture && catena.more === false &&
                            catena.hits?.length === 1 && hit?.work === light && hit.excerpt === citation.excerpt &&
                            hit.ref === citation.ref && hit.sourceUri === citation.uri && hit.printed === citation.printed &&
                            hit.passageUri === 'theologai://passages/' + light + '/' + citation.ref, 'filtered_citation_mismatch');

                        const mixed = await search('unified-search', undefined, 'divine light', 2);
                        const hits = mixed.structuredContent?.queries?.[0]?.providers?.[0]?.hits;
                        const section = hits?.[0]?.locator;
                        const node = hits?.[1]?.locator;
                        check(hits?.length === 2 && section?.kind === 'mcp_resource' && section.uri === flat.uri &&
                            section.documentId === light && section.sectionKey === flat.sectionKey && section.sourceOrdinal === flat.sourceOrdinal &&
                            node?.kind === 'local_node' && node.reader === 'historical_hierarchy_lookup' &&
                            node.documentId === aquinas.public_slug && node.nodeKey === 'article:prima.q012.a005' &&
                            node.uri === 'theologai://documents/' + node.documentId + '#node-' + node.nodeKey, 'unified_search_mismatch');
                        await exactBody('unified-node-body', node.uri);

                        const vocabulary = await search('vocabulary-search', 'heidelberg-catechism', 'penal substitution');
                        const provider = vocabulary.structuredContent?.queries?.[0]?.providers?.find((p: {provider: string}) => p.provider === 'local');
                        const answer = 'theologai://documents/heidelberg-catechism#section-37';
                        check(provider?.notices?.some((n: string) => n.includes('bore wrath')) && uris(provider.hits).includes(answer),
                            'vocabulary_expansion_or_citation_missing');
                        await exactBody('vocabulary-body', answer);

                        const wesleySearch = await search('search:' + wesley, wesley, wesleyFixture.query);
                        const wesleyUri = locator(wesleySearch.structuredContent, 'theologai://documents/' + wesley + '#section-');
                        check(wesleyUri === wesleyFixture.primarySearch.resourceUri, 'wesley_known_sermon_missing');
                        await exactBody('primary-search-body:' + wesley, wesleyUri);
                        const hookerSearch = await probe('global-classic-search:' + hooker, () => client.callTool({
                            name: 'classic_text_lookup', arguments: { query: hookerFixture.query },
                        }));
                        await exactBody('global-search-body:' + hooker, locator(hookerSearch.structuredContent,
                            'theologai://documents/' + hooker + '#section-'));
                    }

                    async function fullChecks() {
                        const catalog = await probe('catalog', () => client.readResource({ uri: 'theologai://primary-sources/catalog' }));
                        check(JSON.parse(catalog.contents[0].text).workCount === expectedCatalogSize, 'catalog_count_mismatch');
                        await probe('classic-catalog', () => client.callTool({ name: 'classic_text_lookup', arguments: { listWorks: true } }));
                        await probe('primary-research-prompt', () => client.getPrompt({ name: 'primary-source-research', arguments: { topic: 'eucharist', authors: 'Erasmus of Rotterdam,Martin Luther', startYear: '500', endYear: '1500', maxSections: '2' } }));
                        await probe('confession-prompt', () => client.getPrompt({ name: 'confession-study', arguments: { topic: 'justification' } }));
                        for (const p of [...core.probes, ...spine.probes]) {
                            await probe('classic-landing:' + p.workId, () => client.callTool({ name: 'classic_text_lookup', arguments: { work: p.workId } }));
                            const page = await probe('browse:' + p.workId, () => client.callTool({ name: 'classic_text_lookup', arguments: { work: p.workId, browseSections: true } }));
                            const next = (page.structuredContent as any)?.directory?.pagination?.nextCursor;
                            if (next)
                                await probe('browse-next:' + p.workId, () => client.callTool({ name: 'classic_text_lookup', arguments: { work: p.workId, browseSections: true, cursor: next } }));
                            await probe('landing:' + p.workId, () => client.readResource({ uri: 'theologai://documents/' + p.workId }));
                            await probe('body:' + p.workId, () => client.readResource({ uri: 'theologai://documents/' + p.workId + '#section-' + p.firstSection.sectionKey }));
                            const global = await probe('global-classic-search:' + p.workId, () => client.callTool({ name: 'classic_text_lookup', arguments: { query: p.query } }));
                            const globalUri = uris(global.structuredContent).find(x => x.startsWith('theologai://documents/' + p.workId + '#section-'));
                            if (!globalUri && p.sourcePackId)
                                throw new AuditFault('assertion','global_search_locator_missing');
                            await probe('global-search-body:' + p.workId, () => client.readResource({ uri: globalUri ?? 'theologai://documents/' + p.workId }));
                            const q = { id: 'scope', text: p.query, work: p.workId, match: 'all_terms', limit: 8, ...(!preview ? { providers: ['local'] } : { searchDepth: 'standard' }) };
                            const primary = await probe('search:' + p.workId, () => client.callTool({ name: 'primary_source_search', arguments: { queries: [q] } }));
                            const primaryUri = uris(primary.structuredContent).find(x => x.startsWith('theologai://documents/' + p.workId + '#section-'));
                            if (!primaryUri)
                                throw new AuditFault('assertion','scoped_search_locator_missing');
                            await probe('primary-search-body:' + p.workId, () => client.readResource({ uri: primaryUri }));
                        }
                        await probe('legacy-regression', () => client.callTool({ name: 'classic_text_lookup', arguments: { work: core.legacyRegression.workId } }));
                        const disabled = await probe('external-disabled', () => client.callTool({ name: 'primary_source_search', arguments: { queries: [{ id: 'external', text: 'Lord Supper', ...(preview ? { searchDepth: 'expanded', expandedLimit: 1 } : { providers: ['ccel'] }), match: 'all_terms', selection: 'relevance', limit: 1 }] } }), !preview);
                        const badCursor = await probe('invalid-classic-cursor', () => client.callTool({ name: 'classic_text_lookup', arguments: { work: core.probes[0].workId, browseSections: true, cursor: 'not-a-valid-cursor' } }), true);
                        check(badCursor.isError === true, 'invalid_cursor_accepted');
                        current='external-disabled';stage='assertion';lastHttpStatus=null;lastHttpEvidence=null;httpObservationProbe=null;
                        check(preview ? !JSON.stringify(disabled).includes('external_discovery_executed') : disabled.isError === true, 'external_disabled_contract');
                        await probe('norton-browse', () => client.callTool({ name: 'classic_text_lookup', arguments: { work: norton.document_id, browseSections: true } }));
                        await probe('norton-body', () => client.readResource({ uri: 'theologai://documents/' + norton.document_id + '#section-' + norton.section_key }));
                        await probe('aquinas-landing', () => client.callTool({ name: 'historical_hierarchy_lookup', arguments: { slug: aquinas.public_slug } }));
                        await probe('aquinas-children', () => client.callTool({ name: 'historical_hierarchy_lookup', arguments: { slug: aquinas.public_slug, browseChildren: true } }));
                        for (const node of directNodes) {
                            await probe('aquinas-node:' + node, () => client.callTool({ name: 'historical_hierarchy_lookup', arguments: { slug: aquinas.public_slug, nodeKey: node } }));
                            await probe('aquinas-resource:' + node, () => client.readResource({ uri: 'theologai://documents/' + aquinas.public_slug + '#node-' + node }));
                        }
                        await probe('aquinas-search', () => client.callTool({ name: 'historical_hierarchy_lookup', arguments: { slug: aquinas.public_slug, query: 'grace', match: 'all_terms' } }));
                        const cursorHistory = new Map<string, string>(), priorCandidates = new Map<string, string[]>();
                        for (const c of language.cases) {
                            current='language:'+c.id;stage='assertion';lastHttpStatus=null;lastHttpEvidence=null;httpObservationProbe=null;failedRequest=undefined;
                            const args = { ...c.arguments };
                            if (c.cursorFrom) {
                                const cursor = cursorHistory.get(c.cursorFrom);
                                if (!cursor)
                                    throw new AuditFault('assertion','language_cursor_missing');
                                args.cursor = cursor;
                            }
                            const value = await probe('language:' + c.id, () => client.callTool({ name: 'original_language_study', arguments: args }), c.mode !== 'success');
                            try{
                                if (c.mode === 'success')
                                    assertLanguageReleaseSuccess(c, value, language, cursorHistory, priorCandidates);
                                else
                                    assertLanguageReleaseError(c, value, args.cursor);
                            }catch{throw new AuditFault('assertion',c.mode==='success'?'language_success_contract':c.mode==='safe-error'?'language_safe_error_contract':'language_input_error_contract');}
                        }
                    }
                }
                catch(error){
                    eraFailed=true;halted=true;await terminalEvidence;
                    const sdkErrorCode=failedRequest?(failedRequest.sdkErrorCode??null):sdkErrorCodeFor(error);
                    const category=failedRequest?.category??(error instanceof AuditFault?error.category:sdkErrorCode==='RequestTimeout'?'timeout':lastHttpStatus!==null&&lastHttpStatus>=400?'http_status':categoryForStage(stage));
                    const observed=requestObservations.get(failedRequest?.probeId??current);
                    // Freeze the awaited operation before close() aborts shared transport/cancellation traffic.
                    originatingFailure={...(failedRequest??observed??{era,probeId:current,httpMethod:'POST',rpcMethod:null,requestId:null,status:lastHttpStatus,evidence:lastHttpEvidence,responseBody:{bytes:0,eof:false,readError:false,deadlineFired:false,headersMs:null,firstByteMs:null,finishedMs:null}}),category,reason:failedRequest?.reason??(error instanceof AuditFault?error.reason:sdkErrorCode==='RequestTimeout'?'sdk_request_timeout':category),sdkErrorCode,stage};
                    originatingFailure.responseBody={...originatingFailure.responseBody};
                    if(!failedRequest&&httpObservationProbe!==current){originatingFailure.status=null;originatingFailure.evidence=null;}
                    throw error;
                }
                finally {
                    try{await client.close();}catch{cleanupFailed=true;if(!eraFailed){current='client-close';stage='cleanup';lastHttpStatus=null;lastHttpEvidence=null;httpObservationProbe=null;throw new AuditFault('cleanup','client_close');}}
                }
            }
        }
        current='dual-era-parity';stage='parity';lastHttpStatus=null;lastHttpEvidence=null;httpObservationProbe=null;sameFingerprints();
    }
    catch(error){const origin=originatingFailure??failedRequest;if(origin){current=origin.probeId;lastHttpStatus=origin.status;lastHttpEvidence=origin.evidence;httpObservationProbe=origin.status===null?null:origin.probeId;}if(originatingFailure)stage=originatingFailure.stage;if((stage as FailureStage)==='assertion'){const failed=[...checks].reverse().find(c=>c.id===current&&c.era===era);if(failed)failed.passed=false;}failureReason=origin?.reason??(error instanceof AuditFault?error.reason:categoryForStage(stage));failure=origin?.category??(error instanceof AuditFault?error.category:lastHttpStatus!==null&&lastHttpStatus>=400?'http_status':categoryForStage(stage));}
    finally {
        try{db.close();}catch{cleanupFailed=true;if(!failure){failure='cleanup';failureReason='database_close';current='database-close';stage='cleanup';lastHttpStatus=null;lastHttpEvidence=null;httpObservationProbe=null;}}
    }
    return { schemaVersion: 'norton-aquinas-live.v1', ...(focused ? {profile:hostedCorpusProfile} : {}), role: options.role, endpoint: options.endpoint, serverVersion: options.serverVersion, productProfile: options.role === 'preview' ? '7' : '6', protocols: ['2025-11-25', '2026-07-28'], summaries, fixtureSha256: hash([core, spine, language]), fingerprints, checks, databaseSha256, manifestSha256, sourceBodyOutput: false, broaderV9Features: false, aggregateResponseBytes: aggregateBytes, durationMs: Date.now() - started,...(failure?{failure:{schemaVersion:'norton-aquinas-live-failure.v1' as const,category:failure,reason:failureReason,stage,role:options.role,era:era||null,probeId:trustedId(current),lastCompletedProbe:checks.some(c=>c.passed)?trustedId([...checks].reverse().find(c=>c.passed)!.id):null,lastCompletedEra:[...checks].reverse().find(c=>c.passed)?.era??null,completedChecks:checks.filter(c=>c.passed).length,httpExchanges:totalExchanges,eraHttpExchanges:eraExchanges,lastHttpStatus,httpObservationProbe:httpObservationProbe?trustedId(httpObservationProbe):null,httpEvidence:lastHttpEvidence,aggregateResponseBytes:aggregateBytes,cleanupFailed,httpMethod:originatingFailure?.httpMethod??null,rpcMethod:originatingFailure?.rpcMethod??null,requestId:originatingFailure?.requestId??null,sdkErrorCode:originatingFailure?.sdkErrorCode??null,responseBody:originatingFailure?.responseBody??null,httpErrorResponse:originatingFailure?.httpErrorResponse??null,secondaryHttpFailure:secondaryHttpFailure?{...secondaryHttpFailure,probeId:trustedId(secondaryHttpFailure.probeId)}:null}}:{}) };
    function sameFingerprints() { check(hash(fingerprints[0]) === hash(fingerprints[1]), 'dual_era_contract_mismatch'); }
}
