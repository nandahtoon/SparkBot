# SparkBot — Cross-tool continuity
Canonical nandahtoon/SparkBot, ID 1467911889. GitHub main is the only active owner-testing baseline; integration/sb-08r is historical. Stable archive/v0.3-family is accepted V0.3. Read AGENTS.md, PROJECT_STATE.json, START_HERE.md, REPOSITORY_GOVERNANCE.md and AI_START_PROMPT.md. Current state supersedes historical work orders.
## Start
Fetch origin. Verify live main SHA and open PRs. Local: git fetch origin; git switch -c sb-<scope> origin/main; node scripts/check-project-context.mjs --preflight. One active topic and PR at a time; reconcile concurrent edits rather than discard them.
## AI Studio
Sync/import latest main; check the exact revision. If local changes exist, preserve them and export a scoped diff against the current source; apply via topic PR to main. Never replace whole App or project with stale generated code. If access unavailable, report blocker. AI Studio preview is not source of truth.
## Finish
Context check, locked Bun dependencies, typecheck, regression, build, exact PR CI. Verify merge tree, report physical/browser testing separately and retain evidence. Current issue #31: owner-reported 8/8 distinct-map PASS for 13/17/18; Levels 21 reef sampling, 22 Aqua reef and 23 current channel physical acceptance are next; prior worlds must remain intact. Preserve 24 IDs, 7 activities, saves, audio, offline. No prototype routes or reopened stale experiments. Production/native/commercial HOLD; main auto-deploy off. No new deployment for documentation-only cleanup. No child PII. Revert scoped PR for rollback.
