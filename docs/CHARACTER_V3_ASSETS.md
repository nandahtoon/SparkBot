# Character V3-A — original mesh asset pipeline

Baseline: accepted Character V2, main dd9a704721ef983b01e3ed28def9e6a6883cbe4c. Separate visual-only branch; no new mission IDs, capabilities, save schema, or dependencies.

## Asset authoring and artist handoff

- Source: `scripts/author-character-armor.mjs`. Original deterministic rounded loft meshes, authored mathematically rather than in Blender. No borrowed assets.
- Runtime: `src/three/assets/characterArmor.v3.json`, standard glTF 2.0 JSON with one embedded buffer, indexed triangles, normals, UVs and PBR reference material. Five character-specific torso silhouettes and shared shoulder/forearm forms, each in detail and eco tiers (14 meshes total). The game preserves its own paint, decals, animated joints, accessories and existing equipment anchors. No extra draw calls for these geometry substitutions.
- Reproduce: `node scripts/author-character-armor.mjs --check`. Regenerate: `node scripts/author-character-armor.mjs`. Export artist files: `node scripts/author-character-armor.mjs --export`. The .gltf and .glb library parts overlap at origin intentionally; import in Blender and select by mesh name. The export is a component library, not a complete skinned character or Blender-authored sculpt.
- Runtime adapter accepts only this fixed embedded glTF layout and validates attributes, bounds and indices; invalid input retains V2 geometry. Arbitrary third-party/artist GLB assets need a separate standard GLTFLoader import and review.
- Detail/eco substitution follows existing graphics budget, preserves touch/paint mesh identities and material instances, and disposes unused geometry. Software rendering uses eco. No network-dependent asset loading; production bundle includes data.

## Review and acceptance

Run existing 3D studio and production browser/offline workflow. Compare all five identities and equipment forms with accepted V2. Inspect both detail/eco, chest emblem placement, shoulders and cuffs, portrait/landscape, accessories, Aqua, Aero and Mega. Space remains studio-only. Automated tests validate geometry, LOD selection, paint material continuity and disposal. No exact concept-art parity, hand-sculpted full character, or numerical tablet FPS claim. Real-device visual/clipping and 20-minute performance acceptance required before merging visual changes; do not promote production.

## Follow-on scope (not implemented here)

Artist-sculpted full-body GLB meshes, texture baking, facial animation polish, full-body transformations and device-measured performance improvements require separate evidence-based work. Retain V2 as stable baseline and coordinate with issue #31.

## V3-B/C visual refinement

V3-A exact head fb1c39a5 Core CI and browser/offline QA PASS (46318958557 / 46318958534). Render inspection shows simplified silhouettes, thin boots, rectangular chest display and oversized white optical housing compared with approved concept. V3-B replaces SparkBot screen with a layered extruded heart/spark reactor, increases boot footprint and toe cap, adds armored shin/status details, adjusts head/eye proportions and dark optical rims, and corrects eyelid shutter travel. These are shared rig changes, not a full-body artist sculpt. Verify chest/equipment intersections, boot contact/clearance, expression and accessories for all identities, software and hardware rendering, physical QA. No new capabilities or save changes.

## V3-D/F — coordinated edition transformation

Latest main reconciled at e65eaa6e; SparkPure/Hero edition helpers and rescue renderer retained. Core CI 46330733471 PASS for 519b5bdc. Edition tiers use shoulder armor, tool plates, pack and wings; drive, flight and work animate existing limb pivots, dual-axis wing hinges and reactor intensity using a 620ms interruptible smoothstep transition. Preview does not grant new abilities, unlocks, change saved chassis, or alter physics. Functional rear mounts take precedence. PBR detail/eco switches retain paint material identity. Check all seven character IDs, tiers 1–4, forms, clipping and return to normal, production offline, and physical devices. Complete body-to-vehicle morph and artist-sculpted full-body model remain out of this implementation; avoid claiming full V3 acceptance until visual and device evidence exists.

## RC2 physical screenshot follow-up

User supplied title screen screenshot showing a Spark edition with front tool covering the central energy emblem, campaign label V0.3.1 RC1, level 3/24. Screenshot establishes visible title UI only, not exact deployed SHA or full physical acceptance. RC2 compacts decorative heart/edition reactor above the mounted front tool (reverts on removal), leaves tool mount and mission rules unchanged, and adds an explicit character RC2 title label without changing campaign version. Added regression and browser title assertion; new exact CI/render and physical review required. No production release.

## Studio reconciliation after owner approval

Owner gave general RC2 go-ahead and requested resolution of Studio conflict through main merge. RC2 7e5b0087 had 265/265 core tests and browser/offline QA PASS. Main 87a43c15 reverted 42 files including accepted character IDs, mission wiring, audio and tests; 216c3e0a added biome ambience preferences on top of that older tree. Recovery uses accepted RC2 runtime as baseline, retains latest governance/docs and environment example, and ports all seven files of the new ambience feature (three overlapping files integrated hunk-by-hunk; four unchanged-base files retained exactly). Generated dev-dist service worker from rollback not adopted. No force push or production promotion. Requires exact reconciled CI, preview and renewed verification of added audio settings. Existing project state document is historical where it conflicts with this recovery record.
