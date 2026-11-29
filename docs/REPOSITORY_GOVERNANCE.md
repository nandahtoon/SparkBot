# SparkBot — Repository governance
Canonical: https://github.com/nandahtoon/SparkBot (ID 1467911889). Cleanup requested by owner on 2026-11-28.

## One active baseline
- main is the owner-testing branch used by AI Studio. The last gameplay baseline at cleanup is 44d97cedff7b7df1267911642d95cb4108e5fa24, merged PR #53, verified PR-head CI 46195707158. Merged tree identical; physical acceptance is NOT complete.
- archive/v0.3-family at 7028aaa5aab718aff4cdbcfaea6cc4d11818ff33 remains accepted V0.3. Keep all archive, release and historical refs; never force push.
- integration/sb-08r is historical only. At audit main is 118 commits ahead and 0 behind. No active work or new PRs against that old branch.
- Use one short-lived sb-* topic branch from live main at a time; target main. Exact head CI and review before owner-testing merge; never infer release approval. Production, native and commercial HOLD; main Vercel auto-deploy disabled. At cleanup the Vercel rate limit blocked new preview; a later test-only preview for PR #58 became READY. No deployment as part of historical cleanup.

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
Owner reported 8/8 PASS for Levels 13/17/18 (distinct map, movement/touch, completion/next, save/offline, 15-minute stability). Context: main 8612edffeea5069131382c0f8c1a3c667f998cbe, offered preview ada233c97fa35cdab8fc275eb454a8299675fe33; exact device/build not separately confirmed. Details in PROJECT_STATE.json. Level 21 reef sampling restored by #60 after stale main update; physical acceptance remains open. Owner requested next increment and merge: Level 22 Aqua Form attached fins/pods, bounded height control, three observations and three samples and dock upload. Owner requested Next: Level 23 timed current channel with ordered gate crossings and supply delivery. Physical acceptance of Levels 21/22/23 remains pending. Verify all before further expansion. No new IDs, arcade expansion or release promotion. Keep 24 IDs, seven existing games, voice, offline and save compatibility. No fake learning mastery, no new tracking.
