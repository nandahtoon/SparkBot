# SparkBot — Repository governance
Canonical: https://github.com/nandahtoon/SparkBot (ID 1467911889). Cleanup requested by owner on 2026-11-28.

## One active baseline
- main is the owner-testing branch used by AI Studio. The last gameplay baseline at cleanup is 44d97cedff7b7df1267911642d95cb4108e5fa24, merged PR #53, verified PR-head CI 46195707158. Merged tree identical; physical acceptance is NOT complete.
- archive/v0.3-family at 7028aaa5aab718aff4cdbcfaea6cc4d11818ff33 remains accepted V0.3. Keep all archive, release and historical refs; never force push.
- integration/sb-08r is historical only. At audit main is 118 commits ahead and 0 behind. No active work or new PRs against that old branch.
- Use one short-lived sb-* topic branch from live main at a time; target main. Exact head CI and review before owner-testing merge; never infer release approval. Production, native and commercial HOLD; main Vercel auto-deploy disabled. Current Vercel rate limit blocks new preview. No deployment as part of cleanup.

## Disposition of pending PRs
| PR | Decision | Retained exact source |
|---|---|---|
| #38 | Closed, deferred experimental rescue/arcade runtime; no bulk merge | 463be9e22af160682f571a7cca3a1a523afdfd0e |
| #40 | Closed, deferred standalone Galactic experiment | 619637d4f8da1ce9f8588e7f5fa939bc11d96b3d |
| #42 | Closed, superseded by main #44/#49 | e966fd555876ff72506d38d466d4dae042ea7fa0 |
| #43 | Closed, superseded 2D preview; keep design table and rules as reference | 735b5deefd481473283993ed11deb8b179f412cc |
#39 deferred, not completed. #31 remains the single active acceptance/backlog issue. Do not reopen old implementation PRs simply because a historical document suggests doing so. Recover specific useful code only after reviewing it against current main in a new scoped PR. Never merge an experimental entrypoint. Prior governance ledger and test evidence remain in Git history at 44d97cedff7b7df1267911642d95cb4108e5fa24 and original PRs; historical documents remain reference, not instructions.
Branch list audit: 63 refs before cleanup (archive/release/old integration/topic/test refs). Branch deletion is not exposed by the current connector; no branches deleted. Do not falsely claim branch cleanup. Unmerged experimental branch tips retained as above.

## Current actual work — SB-M02F RC1
The historical reused-map report and gate above are superseded for the tested scope by owner acceptance, not by automated tests. Prior terrain/rescue acceptance: https://github.com/nandahtoon/SparkBot/pull/65#issuecomment-7295973210. On exact runtime 6ee9c6b2f9652c811c239a032ab496715908190b, the owner explicitly passed Level 13 rescue, Level 17 guardian/exit, Level 18 both bridges and cargo, the three existing ocean missions, companion, saved progress, offline, portrait/landscape and 30-minute stability: https://github.com/nandahtoon/SparkBot/pull/72#issuecomment-7301912321. The map-identity gate is addressed for this candidate; keep unreported per-world reset/replay, individual save/reload, cold offline start and native installation as explicit future checks, not claimed PASS. No additional ocean/mission/arcade expansion authorized. The existing Aqua ability is within the accepted integrated RC1, not a new mission ID. Current next: documentation-only reconciliation, exact CI/re-review, then merge PR #72 if gates pass. Owner explicitly authorizes one production deployment of verified merged RC1 to the existing short link, retaining rollback. General production/public/commercial/native HOLD and auto-deploy off remain; no blanket approval. Keep 24 IDs, seven activities, voice, offline, archive and save compatibility. Historical cleanup data above is retained for audit, not active work orders.
