// Offline replay. Pass a directory containing the inputs named in the source manifest.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { parse } from 'parse5';
import { parseStringPromise } from 'xml2js';
import { publishDirectoryAtomically } from './atomic-publication.ts';
import { compileEditionPackage } from '../src/kernel/editionProvenanceFoundation.ts';

const input = process.argv[2];
if (!input) throw new Error('Supply the directory containing the hash-pinned provider files.');
const specs = JSON.parse(readFileSync('data/historical-sources/research-editions.json','utf8'));
const destination = 'data/historical-source-packs/research-editions';
const digest = data => createHash('sha256').update(data).digest('hex');
const json = data => JSON.stringify(data, null, 2) + '\n';
const attr = (node, name) => node.attrs?.find(a => a.name === name)?.value ?? '';
function* elements(node) {
  if (node.tagName) yield node;
  for (const child of node.childNodes ?? []) yield* elements(child);
}
function plain(node) {
  if (node.nodeName === '#text') return node.value;
  if (node.tagName === 'sup' || /\b(pb|type-footnote|trailer)\b/.test(attr(node,'class'))) return '';
  return (node.childNodes ?? []).map(plain).join('');
}
const clean = str => str.normalize('NFC').replace(/\s+/gu,' ').trim();
async function sections(spec, bytes) {
  const results = [];
  const add = (key, heading, body) => {
    const content = body.trim();
    if (!content) throw new Error('Empty passage: ' + key);
    results.push({sourceOrdinal: results.length+1, sectionKey: key, displayLabel: key, heading, content});
  };
  if (spec.format === 'gutenberg-paragraphs') {
    const raw = bytes.toString('utf8').replace(/\r\n/g,'\n');
    const start = raw.lastIndexOf('\nCONCERNING CHRISTIAN LIBERTY\n');
    const end = raw.indexOf("\nEnd of Project Gutenberg's", start);
    if (start < 0 || end < start) throw new Error('Treatise boundaries missing');
    const paragraphs = raw.slice(start,end).trim().split(/\n\s*\n/).slice(1);
    paragraphs.forEach((p,i) => add('paragraph-' + (i+1), 'Paragraph ' + (i+1), clean(p)));
  } else if (spec.format === 'npnf-chapters') {
    const doc = parse(bytes.toString('utf8'));
    let heading, paragraphs = [];
    for (const p of elements(doc)) {
      if (p.tagName !== 'p') continue;
      const text = clean(plain(p));
      const anchor = (p.childNodes ?? []).find(child => child.tagName === 'a');
      const name = anchor && attr(anchor,'name');
      if (name === 'P6307_2424674') break;
      if (/^P\d+_/.test(name ?? '') && /^Chapter /i.test(text)) {
        if (heading) add('chapter-' + (results.length+1),heading,paragraphs.join('\n\n'));
        heading = text;
        paragraphs = [];
      } else if (heading && text && !/^-+$/.test(text)) paragraphs.push(text);
    }
    add('chapter-' + (results.length+1),heading,paragraphs.join('\n\n'));
    if (results.length !== 46) throw new Error('Expected all 46 chapters');
  } else if (spec.format === 'oll-commentary') {
    const html = execFileSync('unzip',['-p',join(input,spec.filename),'Calvin_0037.html'],{encoding:'utf8',maxBuffer:8_000_000});
    let chapter = 0;
    for (const node of elements(parse(html))) {
      if (node.tagName === 'h2') {
        const id = /^lf0037_head_(\d+)$/.exec(attr(node,'id'));
        if (id) chapter = Number(id[1])-10;
      }
      if (!attr(node,'class').split(' ').includes('commentary_text')) continue;
      if (chapter < 1 || chapter > 16) throw new Error('Unexpected commentary chapter');
      for (const unit of node.childNodes.filter(n => n.tagName === 'div')) {
        const verse = /_com_(\d+)$/.exec(attr(unit,'id'));
        const key = verse ? 'romans-' + chapter + '-' + Number(verse[1]) : 'romans-' + chapter + '-' + attr(unit,'id').split('_').at(-1) + '-additional';
        const heading = verse ? 'Romans ' + chapter + ':' + Number(verse[1]) : 'Romans ' + chapter + ', additional commentary';
        const body = [...elements(unit)].filter(n => n.tagName === 'p').map(p => clean(plain(p))).filter(Boolean).join('\n\n');
        add(key,heading,body);
      }
    }
    if (results.length !== 390) throw new Error('Expected all 390 commentary units');
  } else if (spec.format === 'djvu-pages') {
    const leaves = bytes.toString('utf8').matchAll(/<OBJECT\b[^>]*>[\s\S]*?<\/OBJECT>/g);
    let leaf = -1;
    let start = spec.firstPage;
    let pages = [];
    // A source section holds up to 24 printed pages. Passage lookup indexes each page.
    const finish = end => {
      const part = spec.solidDeclarationPage ? (start < spec.solidDeclarationPage ? 'Epitome, ' : 'Solid Declaration, ') : '';
      add('pages-' + start + '-' + end, part + 'pp. ' + start + '–' + end + ' (scan text and edition notes)', pages.join('\n\n'));
      start = end + 1;
      pages = [];
    };
    for (const [xml] of leaves) {
      leaf++;
      if (leaf < spec.firstLeaf) continue;
      if (leaf > spec.lastLeaf) break;
      const { OBJECT } = await parseStringPromise(xml);
      const paragraphs = OBJECT.HIDDENTEXT.flatMap(t => t.PAGECOLUMN ?? [])
        .flatMap(c => c.REGION ?? []).flatMap(r => r.PARAGRAPH ?? []);
      const lines = paragraphs.map(p => p.LINE.map(line => clean(line.WORD.map(w => w._ ?? '').join(' '))).join('\n'));
      const page = spec.firstPage + leaf - spec.firstLeaf;
      const body = lines.join('\n\n').trim();
      if (!body) throw new Error('Empty scanned page ' + page);
      if (pages.length === 24 || (pages.length && page === spec.solidDeclarationPage)) finish(page - 1);
      pages.push('[Printed page ' + page + ']\n' + body);
    }
    if (leaf < spec.lastLeaf) throw new Error('Missing scanned pages: ' + spec.edition);
    finish(spec.firstPage + spec.lastLeaf - spec.firstLeaf);
  } else throw new Error('Unrecognized source layout: ' + spec.format);
  return results;
}
const members = [];
const files = new Map();
for (const spec of specs) {
  const reviewedAt = spec.format === 'djvu-pages' ? spec.acquiredAt.slice(0,10) : '2026-12-03';
  const raw = readFileSync(join(input,spec.filename));
  if (digest(raw) !== spec.sha256) throw new Error('Source hash mismatch: ' + spec.filename);
  const rightsInstrument = { instrumentId:'edition-public-domain',kind:'public_domain_statement',label:spec.label,url:spec.authority };
  const rights = { status:'public_domain',basis:spec.rights,jurisdiction:'United States',reviewedAt };
  const group = (names,role,empty) => ({metadataStatus:names.length?'reviewed':empty,contributors:names.map(name=>({name,role}))});
  const edition = { editionId:spec.edition, workId:spec.work, language:'en',
    contributorGroups:{translation:group(spec.translators,'translator','unknown'),editing:group([],'editor','unknown'),
      revision:group(spec.reviser?[spec.reviser]:[],'reviser','unknown')},
    publication:spec.label,version:spec.edition+'-normalized-v1',
    source:{locator:spec.url,pin:{kind:'sha256',value:spec.sha256},sha256:spec.sha256,bytes:raw.length,acquiredAt:spec.acquiredAt.slice(0,10)},
    underlyingWorkRights:{...rights,evidenceInstrument:rightsInstrument},
    exactArtifactRights:{...rights,territorialScope:'United States',rightsInstrument,
      attributionNotice:spec.label,attributionRequirement:'project_policy',shareAlike:'not_required',modifications:'permitted',
      modificationTerms:'Preserve historical wording and distinguish editorial material.',redistributionApproved:true,redistributionApprovedAsOf:reviewedAt},
    provenance:{status:'verified_with_uncertainty',uncertainty:spec.scope,reviewedAt} };
  const compiled = compileEditionPackage({schemaVersion:'edition-provenance-foundation.v1',sectionKeyPolicy:'frozen_reviewed_v1',contentFormat:'plain_text',
    work:{workId:spec.work,title:spec.title,creatorMetadataStatus:'reviewed',creators:[{name:spec.author,role:'author'}]},
    edition,sections:await sections(spec,raw)});
  const sourcePath = 'editions/'+spec.edition+'.json';
  files.set(sourcePath, json(compiled.package));
  const [startYear,endYear] = spec.years;
  members.push({id:spec.edition,sourcePath,packageSha256:compiled.sha256,
    normalizedTextRights:{status:'no_known_conflict',scope:'normalized_public_domain_text_only',basis:spec.rights,reviewedAt},
    artifacts:[{artifactId:spec.edition+'-source',role:'authority',locator:spec.url,sha256:spec.sha256,bytes:raw.length,acquiredAt:spec.acquiredAt}],
    catalog:{...(spec.aliases ? { presentation: {
        displayTitle: spec.displayTitle ?? spec.title, lookupAliases: [spec.work, spec.title, ...spec.aliases],
      } } : {}), composition:{label:spec.compositionLabel ?? (startYear === endYear ? String(startYear) : startYear+'–'+endYear),startYear,endYear},
      compositionProvenanceSources:[{sourceId:'hist-meta-'+spec.edition,label:spec.label,url:spec.authority}]}});
}
const manifest = json({schemaVersion:'historical-source-pack-manifest.v1',packId:'theologai-research-editions',revision:2,
  rightsScope:'normalized_public_domain_text_only',members});
files.set('manifest.json', manifest);
files.set('manifest.sha256', digest(manifest) + '  manifest.json\n');
const staging = mkdtempSync(join(dirname(destination), '.research-editions-'));
try {
  mkdirSync(join(staging, 'editions'));
  for (const [path, content] of files) writeFileSync(join(staging, path), content);
  publishDirectoryAtomically(staging, destination);
} finally {
  rmSync(staging, { recursive: true, force: true });
}
