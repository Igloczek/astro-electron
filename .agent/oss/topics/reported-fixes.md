# Fixing a user's report

Fixes kept being announced as done and then the reporter came back, again and again, saying it
still didn't work. So a fix for a problem someone other than the maintainer reported (in an issue or
in their own pull request), whatever kind of change it is, ships only when we are sure it fixes
**their** problem. Which path it takes depends on the channel and on whether we can prove it
ourselves, never on how urgent it is.

Work no user reported (Dependabot, refactors, our own fixes and features) keeps the normal flow:
merge when reviewed and green, then [releases](releases.md).

Apply [the feature decision](autonomy.md#is-a-feature-needed) before choosing a path. The default
alpha tests a justified change against the reporter's outcome. It cannot establish the need for
a speculative feature.

## Proof and confirmation

Check the entire recorded acceptance for the original problem. In `acceptanceProof`, name
the reproducing test (`test` for `fixed-in`) and cite the reporter's words (`confirmation` for
`final`). Return null for each missing or partial proof. On an unresolved mismatch return
both null, alert the owner and arrange a nudge on resolution. Preserve agreed requirements
until reconciled with the reporter. Never claim a partial result as the whole fix.

- **Proven by us** means a red-first test reproduces the reporter's own failure (the same error,
  status or wrong output, under the conditions their report names, built from their data: their
  logs, responses, files, steps), fails on the default branch and passes with the fix; or we
  reproduced it and verified the fix on a setup we actually have that matches theirs, recorded in
  the pull request. A test that only exercises the code path, passes on the default branch, or
  models our guess at their setup does not count. When in doubt, it is not proven.
- **Confirmed** means an explicit statement from the reporter that the named build or release no
  longer shows it. A reporter who reports observing the expected fix with nothing still broken
  (for example, "seems to work, I see the path now; will check again during the week") counts as
  confirmed: do not hold the merge or release for a casual promised recheck, because users rarely
  return if nothing breaks again and shipping a working fix is already strictly better. Still hold
  if anything remains broken, it only partially works, or the reporter has not tested the actual
  failing scenario from the issue yet. Another affected user's word is recorded and helps, but it
  does not confirm: when only others answer on an alpha, it is a blocker for the maintainer
  ([escalation](escalation.md)). A 👍, a thanks or silence is not a confirmation. A user who still
  has the problem on the latest build blocks the merge until it is solved or the maintainer decides.

## Channels with alphas (`ha`, `py-asset`)

- **Alpha path (the default).** The fix ships first as an alpha built from its unmerged branch
  ([alphas](alphas.md)), even when a test reproduces the problem: the test proves our model of the
  bug, only the reporter's setup proves theirs is gone. The pull request stays open and merges only
  after a confirmation; then the stable release is cut at once ([releases](releases.md)).
- **Hotfix fast path.** Only for something absolutely urgent, breaking or critical for users (it
  stops working or fails to load for them, configuration or data is lost, a security problem or a
  leaked credential, a regression the latest release introduced; the project's `AGENTS.md` may name
  examples) **and** proven by us. It merges once reviewed and green and ships at once as a stable
  release; our proof is the confirmation that lets it ship.
- **An urgent fix we cannot prove** (it depends on a device, firmware, account, upstream setup or
  data we do not have, or the case does not reproduce) gets only an alpha and waits for the
  reporter, however urgent.
- **Who decides.** The `Build #N` thread proposes the path in the pull request body (the
  reproducing test and its red run, or what we do not have); `Chief of staff` decides it in its merge
  review. When in doubt, the alpha. A fast-path fix the reporter says still fails proved its test
  wrong: every further fix for that issue takes the alpha path.

## Channels without alphas (`npm`)

npm packages are easy for us to test, so a reported bug is fixed only once we reproduce it, and
users never get builds of unmerged branches.

- **Reproduced.** A red-first test reproduces the reported failure. The pull request merges once
  reviewed and green and ships at once as a stable release ([releases](releases.md)): the test is
  the confirmation that lets it ship.
- **Not reproduced.** Nothing merges or ships for it, and we claim nothing: no guessed fix, no
  "should fix it", no test build. Ask for a minimal reproduction (template in
  [comments](../templates/comments.md)), label `needs-repro`, keep the issue open. Once what they
  send lets a test fail, it is the reproduced case.
- **Still fails after a release**: the test missed something about their setup. It takes the same
  two paths: a new red-first test that captures the difference, or a reproduction request.

## Comment order

Every path ends with one [final comment](final-comment.md), and nothing is posted after it. Wording
is in [templates/comments.md](../templates/comments.md). Each step updates the issue's ledger, and
only the issue's workflow posts, through the gate ([issue-ledger](issue-ledger.md)); a build or
release reaches it with `oss_issue.ts nudge N`: `fix-in-build` with the alpha or release,
`test-passing` with the test that reproduces the reporter's case, `reporter-confirmed` with their
exact words; `fixed-in` and `final` refuse until the ledger allows them.

- **Alpha path:** alpha comment (`awaiting-confirmation`) → the reporter confirms → route it to the
  `Build #N` thread and `Chief of staff`, remove `awaiting-confirmation` and post nothing yet → the
  pull request merges and the stable release ships at once → the final comment, which closes the
  issue.
- **Fast path and npm:** the pull request merges and the stable release ships at once → the "Fixed
  in X.Y.Z" comment (names the test, links the release, asks them to confirm; no thanks, no star;
  `awaiting-confirmation`) → the reporter confirms → the final comment, which closes the issue.
- **An answer or workaround** (no release): the reporter says it worked → the final comment without
  the release parts, which closes the issue.
- **It still fails:** the build thread works on. After an alpha, the next alpha gets a new comment.
  After a fast-path release, the next fix takes the alpha path (npm: a new test or a reproduction
  request).
- **No answer:** one reminder ([comms](comms.md)), then, on an alpha, a blocker
  ([escalation](escalation.md)). Never merge,
  close or call it confirmed on the assumption that it works.
- **The fix is dropped:** as [alphas](alphas.md) says: a nudge, the workflow's reply telling anyone
  on its alpha to go back to the latest stable release, then the pull request closes (its alphas
  get deleted). Dropping a fix does not
  close the issue ([closing](closing.md)).

## Don't stall on a silent reporter

When the likely cause can be reproduced in our fixtures or on a setup we have, start the build
instead of waiting for the reporter's data; ask only for what cannot be reproduced locally.
Building never replaces the confirmation the path needs.

## The pull request

- Opened with `Refs #N`, never a closing keyword ([closing](closing.md)), and the proposed path in
  its body.
- **The code that merges is the code that was confirmed.** `git diff <alpha tag> <PR head>` over the
  shipped code is empty, or differs only by a conflict-free rebase on the default branch
  (`git range-diff`); any other change needs a new alpha and a new confirmation.
- `Chief of staff` merges a pull request tied to a user's report only when its decided path is met:
  proven by us (fast path or npm), or its alpha confirmed. Green checks alone, a test of a guess or
  silence are never enough. Only the maintainer can waive a confirmation.
