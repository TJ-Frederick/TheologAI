# Current release snapshot

<!-- theologai-release-authority v1 role=current-snapshot current=self -->

This dated, sanitized record is the repository's sole present-tense release
identity authority. [Deployment instructions](DEPLOYMENT.md) describe future releases.
The target configuration lives in [wrangler.toml](../wrangler.toml).

## Pack 3 and Wave 2A · December 31, 2026

[PR #253](https://github.com/TJ-Frederick/TheologAI/pull/253) shipped 45 historical works plus the Aquinas hierarchy, unified search, passage continuation and filtered Scripture citations.
The owner authorized a direct Wrangler upload of one bundle to both environments.
Final routing was verified at 15:58:48 UTC. Local Workerd and both live endpoints
each passed all 28 focused checks (14 per protocol, 2025-11-25 and 2026-07-28).

- Merged main `445b06f350ae683c3befc924eb3ac278e1342814`
- Source tree `492479adbd01d5ddf9c66557c6f5f6d816487eb6`
- Worker SHA-256 `11da58e2648195d8cc4f51d8ba7b4a81626fac489bdf2defbdaed110136739c3`
- Shared D1 `theologai-preview-20261227-pack3-a` / `cf95f1af-73a9-436c-a408-37d10ab46e2d`

### Production · 100% on `theologai`

- Deployment `812bdeac-28c1-4896-b849-f00f407feb99`
- Worker `2f272a03-93a7-4d21-96e8-4994c30d4bee`
- Acceptance receipt SHA-256 `905d8f892522598774e5d4222ef16639abc4c6aa4a98592adb4d9280b35a2331`

### Preview · 100% on `theologai-preview`

- Deployment `723eb542-1087-4b47-bfd3-aacd1da8b8da`
- Worker `80f4e18b-39e1-47c2-b950-bcc00d59d2ca`
- Acceptance receipt SHA-256 `2d8457e6dc9657e37161f39f0b7432abe9735c98bcb9213acff41ea2d55f03dc`

## Retained December 8 rollback pair

Rollback requires a separate owner decision. The previous production version
`70a1f83a-96d2-4d63-8943-12b83033f8c0` still binds
`theologai-preview-20261204-historical-228-a` / `8201e0c8-c192-4300-8451-bf6caf0f4824`.
Keep this database intact. [Earlier release history](https://github.com/TJ-Frederick/TheologAI/blob/445b06f350ae683c3befc924eb3ac278e1342814/docs/CURRENT-RELEASE.md).
