# docraptor-client — Backlog plan

As of 2026-12-30. Tier 6. Tracker: GitHub AFixt/docraptor-client (moved from eventably; the old name redirects).
Open on 2026-12-30: issue #77.

## Goal

v1.2.0 is on main. `npm run security:semgrep` and `npm run security:osv` both exit 0.

## Definition of Done

- [x] PR #68 (Release v1.2.0) merged to main by Karl, tag `v1.2.0` and GitHub release exist.
- [x] #66 closed: `npm run security:semgrep` exits 0 with no blanket rule disables.
- [x] #65 closed on 2026-12-23, when `npm run security:osv` exited 0; `npm ls axe-core` shows no real axe-core.
- [x] `npm run check:all` passes under Node 24 on develop.
- [ ] Each PR has a `/pr-review` verdict recorded at its head before merge.

Nothing outside this list is required for Done.

## Finish first: existing work

None.

## Work items (in order)

### Milestone 1 — release (done)

- PR #68 Release v1.2.0. Done 2026-12-23.
  - Verify: `git merge-base --is-ancestor 806882a origin/main`; `gh release view v1.2.0`.
- PR #79 Release v1.2.1. Done 2026-12-30. It brought the axios fix (#73), the corrupted-PDF fix
  (#81), and the tagged-PDF and error-log fixes (#82) to main.
  - Verify: `git merge-base --is-ancestor v1.2.1 origin/main`; `gh release view v1.2.1`.

### Milestone 2 — scanners green (done)

- #66a Pin 25 action tags to release SHAs. Done 2026-12-02 in PR #71.
- #66b Check 8 nodejsscan findings on `index.js`. Done 2026-12-02 in PR #71: they are notices that
  a control is present, and are suppressed by rule id.
- #65 Clear dev advisories. Done 2026-12-23 in PRs #72 and #73.
  - Verify: `npm run security:osv && npm run check:all`.

## Close or defer (not in this plan)

- Defer: `extrareqp2` (through `pm2`, dev-only) vendors axios 0.21.4. Tracked in #77.
- Defer: `ecosystem.config.js` sets `watch: true`, so the app's own log writes restart it under pm2
  (found in PR #72). No issue is filed.
- Defer: `"private": true` from `chore/npm-visibility-lockdown`. No issue is filed.

## Decisions needed from Karl

None.

## Guardrails against drift

- New issues filed after 2026-11-28 do not enter this plan unless they block a Done line.
- No refactors, upgrades or "while I'm here" changes beyond the listed items.
- Each PR maps to one listed item and says "Closes #N" or "Part of #N".
- Change this plan only by editing it with a dated Change log line stating why.
- Stop condition: when every Done line is checked, stop and report.
- No API change: `/pdf` ids and the 400 error body stay as ADR 0002 pins them.

## Risks

- measured: new advisories turn `security:osv` red again. On 2026-12-30 it exits 1 on js-yaml
  (GHSA-2xrw-5p2q-h55j) and minimatch (GHSA-p9q2-3w37-w9wr), both dev-only. No issue is filed.
- measured: a fresh worktree needs `mkdir logs` or tests ENOENT. Mitigation: create it first.

## Change log

- 2026-11-28: Created from the backlog (2 issues, 1 PR, no Jira).
- 2026-12-23: Refreshed against the tracker and develop@ebeac2e. #66 and the v1.2.0 release are done, and
  the code for #65 is merged. The old Decision 1 (unpushed action pins) is settled: PR #71 replaced them.
  Dropped the `@pm2/agent` hold guardrail, because PR #72 removed the override.
- 2026-12-30: Removed "Current state", which was out of date, and updated the lines that listed #65 and
  #69 as open. #65 closed on 2026-12-23 and #77 tracks the vendored axios. Both decisions are settled.
  Recorded that `security:osv` is red again.
- 2026-12-30: Moved #79 to done and removed its WIP rule, because v1.2.1 is released.
