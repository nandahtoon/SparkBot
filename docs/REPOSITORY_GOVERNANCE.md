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

## Current actual work
Level 18 screenshot confirms spatial movement and medicine cargo in AI Studio, but owner reports Levels 13 and 18 reuse the same map. Not a full pass. Next only: make 13 rescue, 18 delivery and 17 energy visually and structurally distinct in the existing main renderer, starting with Level 18. Distinct terrain/layout, destinations, recognizable props, remove irrelevant portal/energy props from delivery/rescue; validate actual scene and full mission on device, entry, reset/exit, save/reload, portrait/landscape. Do not expand to ocean/new IDs/arcade until the map defect and acceptance are addressed. Keep 24 IDs, seven existing games, voice, offline and save compatibility. No fake learning mastery, no new tracking.
