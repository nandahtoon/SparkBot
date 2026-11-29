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
