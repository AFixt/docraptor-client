# docraptor-client — Backlog plan

As of 2026-12-23. Tier 6. Tracker: GitHub AFixt/docraptor-client (moved from eventably; the old name redirects).
Sources read: 1 open issue (#65), 1 open PR (this plan, #69), memory
`backlog/github/eventably__docraptor-client.md`, Jira (CISO-78 and CISO-82, both Done),
origin/develop@ebeac2e (2026-12-23) and origin/main@12f76aa (2026-12-23, v1.2.0), both fetched 2026-12-23.
Not checked: `npm run security:owasp` locally (needs Docker); `npm run check:all` on main.

## Goal

v1.2.0 is on main. `npm run security:semgrep` and `npm run security:osv` both exit 0.

## Definition of Done

- [x] PR #68 (Release v1.2.0) merged to main by Karl, tag `v1.2.0` and GitHub release exist.
- [x] #66 closed: `npm run security:semgrep` exits 0 with no blanket rule disables.
- [ ] #65 closed: `npm run security:osv` exits 0; `npm ls axe-core` resolves to the empty stub.
- [x] `npm run check:all` passes under Node 24 on develop.
- [ ] Each PR has a `/pr-review` verdict recorded at its head before merge.

Nothing outside this list is required for Done.

## Current state

- measured: PR #68 merged 2026-12-23. Tag `v1.2.0` is at 12f76aa and the GitHub release exists. #76 merged main back.
- measured: `security:semgrep`, `security:osv` and `check:all` all exit 0 on develop@ebeac2e under Node 24.24.0.
- measured: #66 closed 2026-12-02 by PR #71. The `index.js` suppressions each name one or more rule ids.
- measured: #65 is still open, but its fixes are on develop (#72, #73). `npm ls axe-core` is empty:
  nothing depends on axe-core now, so the stub override has nothing to replace. `npm run check:no-axe` passes.
- measured: `pm2` 7.1.2 still brings in `extrareqp2` 1.0.0, which vendors axios 0.21.4. OWASP
  Dependency-Check reports it and osv-scanner does not. `extrareqp2` has no newer release.
- measured: PRs #68 and #70 to #76 each have an approve verdict recorded at the merged head. Only #69 is left.
- measured: main does not have PR #73, so main resolves axios 1.21.1, a production dependency.
  GHSA-26pv-57r2-4g6r (medium) is fixed in 1.22.0.
- measured: branch `chore/npm-visibility-lockdown` is unmerged; its PR #46 was closed. The axe-core
  override it adds is already on develop. Its `"private": true` in `package.json` is not.

## Finish first: existing work

1. PR #69 (this plan): run `/pr-review`, then merge.

- WIP rule: no new PR opens while #69 is open.

## Work items (in order)

### Milestone 1 — release (done)

- PR #68 Release v1.2.0. Done 2026-12-23.
  - Verify: `git merge-base --is-ancestor 806882a origin/main`; `gh release view v1.2.0`.

### Milestone 2 — scanners green

- #66a Pin 25 action tags to release SHAs. Done 2026-12-02 in PR #71.
- #66b Check 8 nodejsscan findings on `index.js`. Done 2026-12-02 in PR #71: they are notices that
  a control is present, and are suppressed by rule id.
- #65 Clear dev advisories. Code done in PRs #72 and #73; the issue is still open.
  - Done when: #65 is closed. Verify: `npm run security:osv && npm run check:all`.
  - Size: S. Depends on: Decision 1.

## Close or defer (not in this plan)

- Defer: `ecosystem.config.js` sets `watch: true`, so the app's own log writes restart it under pm2
  (found in PR #72). No issue is filed.
- Defer: `"private": true` from `chore/npm-visibility-lockdown`. No issue is filed.

## Decisions needed from Karl

1. Close #65 while the vendored axios in `extrareqp2` remains? Recommended: yes. Its acceptance
   criteria are met and no upstream fix exists; track the vendored copy in its own issue. Blocks #65.
2. Release PR #73 to main as a patch version? Recommended: yes, because it carries the production
   axios fix. Not required for Done.

## Guardrails against drift

- New issues filed after 2026-11-28 do not enter this plan unless they block a Done line.
- No refactors, upgrades or "while I'm here" changes beyond the listed items.
- Each PR maps to one listed item and says "Closes #N" or "Part of #N".
- Change this plan only by editing it with a dated Change log line stating why.
- Stop condition: when every Done line is checked, stop and report.
- No API change: `/pdf` ids and the 400 error body stay as ADR 0002 pins them.

## Risks

- hypothesis: a new advisory turns `security:osv` red again before #65 closes, as happened after
  PR #72. Mitigation: rerun it just before closing.
- measured: a fresh worktree needs `mkdir logs` or tests ENOENT. Mitigation: create it first.

## Change log

- 2026-11-28: Created from the backlog (2 issues, 1 PR, no Jira).
- 2026-12-23: Refreshed against the tracker and develop@ebeac2e. #66 and the v1.2.0 release are done, and
  the code for #65 is merged. The old Decision 1 (unpushed action pins) is settled: PR #71 replaced them.
  Dropped the `@pm2/agent` hold guardrail, because PR #72 removed the override.
