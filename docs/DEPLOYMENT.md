# Deploy TheologAI

## App changes

1. Merge a reviewed PR after all five PR checks pass. Open **Actions → Deploy Worker → Run workflow** on `main`. The build has no Cloudflare credentials.
2. Approve **preview**. The job checks the shared D1 schema and corpus identity with one metadata query, uploads the prebuilt Worker, checks 100% routing and tests both MCP protocols at `https://preview-mcp.theologai.xyz/mcp`.
3. Review the Preview result and approve **production**. It uploads the same bundle to `theologai` and repeats routing and smoke checks at `https://mcp.theologai.xyz/mcp`. Record the version, deployment and D1 from the run summary in [the release snapshot](CURRENT-RELEASE.md). Keep the previous Worker and D1 together.

Both jobs use [wrangler.toml](../wrangler.toml). Keep both environment reviewers while preview credentials have broad access. Each environment must allow branch `main`. If an upload or smoke fails, inspect active routing before taking further action. A failed smoke can leave the new version live.

## Corpus changes on Cloudflare Free

**Seed Day** — From a clean checkout of the reviewed corpus with dependencies installed, use an owner-authorized operator session. Pick a unique name and create one empty, unbound D1. Review any existing local seed before replacing it.

```bash
npm run build:db && npm run data:verify-db
npm run d1:seed:export -- --clean && npm run d1:seed:verify
name="theologai-preview-$(date -u +%Y%m%d)-pack4-a"
npx --no-install wrangler d1 create "$name"
# Copy the new UUID from the creation result and check both values.
id="<new UUID>"
npm run d1:preview:candidate:prepare -- --remote \
  --candidate-d1-name "$name" --candidate-d1-id "$id" \
  --confirm-candidate-d1-name "$name" --confirm-candidate-d1-id "$id"
```

Stop at `seeded-unverified`. Keep other writers off the candidate. If the outcome is uncertain, stop and inspect it before doing anything else. [Local data verification](D1-DATA-WORKFLOW.md) covers import fidelity and FTS.

**Ship Day** — After the next 00:00 UTC reset, update `database_name` and `database_id` in both D1 blocks in `wrangler.toml` in the corpus PR. Follow the app steps above. Deployment never seeds or migrates D1.

## Rollback

With owner approval, confirm the retained D1 exists and use the previous **Worker version** from the snapshot. For the December 8 production pair, run

```bash
npx --no-install wrangler rollback 70a1f83a-96d2-4d63-8943-12b83033f8c0 --name theologai --env="" --message "Restore December 8 release"
```

Verify production routing, the restored D1 binding and MCP responses. Update the snapshot and reconcile Wrangler before the next deployment.
