# Character Collection V2 — visual acceptance

Reference: owner-approved five-character concept in SparkBot character-design chat, 2026-11-28. Main campaign coordination: issue #31; implementation: PR #63.

## Run the actual shared rig

Checkout `design/character-collection-v2`, install locked dependencies using the repository CI procedure, run `npm run dev`, then open `http://localhost:3000/tools/character-review.html`. This developer-only Vite page is not a production build entry or game route. It does not persist saves or touch campaign state. Studio lighting is for review, not a substitute for gameplay screenshots. Select each existing character and paint defaults, then choose bare, wheels, treads, jump, boost and Mega. Capture front, 3/4, side and rear PNGs. Spin for inspection. Select every shop accessory and each expression. Record device, browser, commit and observed results.

## Acceptance gates (all NOT_RUN until observed)

- Compare proportions, face, silhouette and primary color against approved art: all five characters, all angles. Record deviations; no pixel-exact claim.
- Sprout/RoboBuddy pack and Sprout scarf tail stow when rear equipment is present; Nova decorative wing meshes stow, preserving face and medallion. Removal restores them. This conservative visibility fallback is not a mechanical folding animation. Check remaining intersections (including shop accessories, arms, wheels/treads, thruster/booster together and Aqua).
- Confirm actual workshop and mission renderer matches approved visual identity. Check facial expressions, paint/decal compatibility, and equipment activation. Studio FPS and draw calls are diagnostic only; measure gameplay frame times separately on real devices.
- Physical tablet portrait/landscape, 15–20 minute play, save/offline, prior accepted maps and pending reef missions. No production release until accepted.

No new gameplay IDs, capabilities, map content, dependency, or production deploy in this workstream.

## Transformation review scope

Aqua is an existing mission form, now animated on the robot visual body. Aero is an airborne visual pose using existing jump/boost equipment, not a new flight capability. Space is a studio-only SparkBot suit prototype, deliberately excluded from production mission/loadout IDs; character and shop accessory selection is locked while inspecting it and restored on exit. Select Aqua/Aero/Space in the studio, inspect front/side/rear and deployment, and check return to the normal rig. Browser workflow captures 31 views including five Space views; successful capture does not establish concept fidelity or physical performance.

## Release boundary

Verify exact-head Core CI and visual review, inspect screenshots, then test a review build on physical tablet before main merge or production promotion. Check all characters, equipped and unequipped forms, Level 22 dock/depth/sample/upload, jump/boost controls, paint/accessories, 15–20 minute session, save and offline. Keep space gameplay/physics outside this PR. Coordinate via #31 and #63.

## V2-G release-candidate verification

- RC1 candidate: `da11c371306b1da6568f868162740dd12da1bd08`; core CI 46214829420 and studio visual QA 46214829400 PASS. Artifact 15291601527 contains the 31 studio captures and metrics.
- Vercel testing-only deployment: https://sparkbot-3z5hb9jen-btk10.vercel.app/ (READY, HTTP 200 through authorized access; preview protection retained). Production and main unchanged.
- Added `scripts/character-game-smoke.mjs` to test the real app title/profile flow, all five character selections, selected character persistence across reload, Mission 1 entry, portrait/landscape screenshots and uncaught page errors. This is a fresh browser profile on the dev server, not a physical tablet or production offline test. Exact new CI results are required.
- Physical-device report has not been provided. Main merge and production promotion remain HOLD. Do not infer PASS from a continuation message. Space remains studio-only; no new campaign mechanics.
