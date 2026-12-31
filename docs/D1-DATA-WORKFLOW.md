# D1 schema and corpus workflow

<!-- theologai-release-authority v1 role=data-runbook current=docs/CURRENT-RELEASE.md -->

See the [current release snapshot](CURRENT-RELEASE.md) for live assignments and
the [deployment guide](DEPLOYMENT.md) for the two-day seed and cutover procedure.
The [425 MiB capacity gate](RELEASE-CORPUS-CAPACITY.md) applies to local release builds.

## Build and verify locally

Requirements are Node 22, the project dependencies, and the `sqlite3` command.

```bash
npm run data:verify-sources
npm run build:db
npm run data:verify-db
npm run d1:seed:export
npm run d1:seed:verify
npm run d1:seed:verify-import
npm run d1:seed:verify-workerd
```

The exporter creates `scripts/d1-seed/`. It refuses to overwrite a non-empty
seed directory. After inspecting an old artifact, replace it explicitly:

```bash
npm run d1:seed:export -- --clean
```

The exporter verifies a complete staged seed before installing it. Without
`--clean`, an existing empty destination must grant the exporter write and
search access, and the replacement retains its ordinary permission bits.
A successful `--clean` replacement uses directory permissions derived from the
process umask. In either case, ownership and ACL inheritance follow the
filesystem rules for a new directory under `scripts/`.

For a separately built database, pass exactly one explicit `.db` path:

```bash
npm run d1:seed:export -- --database /absolute/path/to/corpus.db --clean
THEOLOGAI_TEST_DATABASE_PATH=/absolute/path/to/corpus.db npm run d1:seed:verify-workerd
```

The Workerd verifier uses that generated database only to enumerate authority queries. It still imports every seed file through local Wrangler and checks the actual D1 results in one owned Workerd runtime. A missing generated source is an error; it does not rebuild or substitute another database.

The exporter is read-only with respect to its source database. It verifies the
canonical source checksums and database row counts, derives columns and primary
key ordering from that database, and uses the ordered migration set named by the
source manifest. It never copies migration SQL into the seed.

Each SQL file is generated in an explicit table and primary-key order. Files
target 8 MiB, and every individual statement is checked against D1's current
100,000-byte maximum. Long historical sections are assembled from smaller,
byte-validated statements. `seed-manifest.json` records, in application order:

- the full source-inventory hash, scoped D1 materialization identity, and ordered migration hashes;
- every seed file's SHA-256 and byte size;
- statement and inserted-row counts;
- the D1 statement and target-file limits used by the exporter; and
- aggregate counts.

These limits were checked against the Cloudflare D1 limits documentation on
2026-07-09. Re-check the official limit before changing the constants in
`scripts/d1-seed-utils.ts`:
<https://developers.cloudflare.com/d1/platform/limits/>.

The seed SQL and generated seed manifest are intentionally ignored by Git. The
tracked exporter, verifier, canonical source manifest, schema migrations, and
this runbook are the reproducibility contract.

The seed populates the canonical tables, builds all four FTS indexes and
checks their integrity before inserting the corpus seal. Never resume a failed
import into a partially populated target.

### Corpus identity

When a canonical source changes, update its checksum in `data/data-manifest.json`
and verify the complete source inventory. `materializations.d1.inputs` is the
explicit allowlist of files read by `scripts/build-database.ts`. The build fails
if it reads an undeclared source or leaves a declared D1 input unused.

`theologai_metadata.corpus_manifest_sha256` stores a canonical D1 materialization
identity, despite the legacy column name. The identity covers the D1 identity and
transform versions, schema version plus every ordered migration path/checksum,
sorted D1 input paths/checksums, and sorted
expected table counts. The generated UBS parallel-passage artifact is now a D1
input; the smaller curated legacy parallel corpus remains Worker-bundled and is
not a D1 input. The seed manifest records the full inventory
hash separately for provenance. Changing a non-D1 source therefore does not
claim that D1 changed; changing any D1 input or materialization contract still
blocks deployment until the corresponding database is prepared.

The import verifiers complement each other. `verify-import` compares deterministic
table hashes against SQLite. `verify-workerd` runs the seed through local D1
and checks the resulting database with the application queries.

## Optional local D1 rehearsal

Wrangler defaults D1 commands to local state, but specify `--local` explicitly
in operational commands. Apply the tracked schema first, then the generated
seed files in manifest order. Do not use shell glob order as a substitute for
the order in `seed-manifest.json`.

```bash
npx wrangler d1 migrations apply THEOLOGAI_DB --local
npm run d1:seed:verify
```

Then execute each manifest-listed SQL file against the local binding:

```bash
npx wrangler d1 execute THEOLOGAI_DB --local --file=scripts/d1-seed/00-empty-target-check-000.sql
# Continue with each remaining file in seed-manifest.json order.
```

The first seed file deliberately fails unless all corpus and FTS tables are
empty. Normal inserts also omit conflict suppression, so duplicate or partial
loads fail visibly instead of silently producing mixed corpora. If an import is
interrupted, discard the local target, recreate it, and restart from an empty
database.

[Earlier preparation and activation records](https://github.com/TJ-Frederick/TheologAI/blob/445b06f350ae683c3befc924eb3ac278e1342814/docs/D1-DATA-WORKFLOW.md)
