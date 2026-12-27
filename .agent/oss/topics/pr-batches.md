# Pull request batches

Waves of external pull requests go through a cheap read-only pass before full issue runs start:
sieve each PR once, wait for activity to settle, plan them together by problem, then run
`oss-issue` in plan order.

## Waiting pull requests

A pull request is **waiting** when it is open, not a draft, authored by neither the maintainer nor
a bot (Dependabot keeps going straight to `oss-issue`), not on hold, has no live `oss-issue` run and
nothing decided: no ledger, or one with only its init and claims (a run that was cut short). Always derive this from GitHub, the ledger, holds and workflow runs rather
than remembered state.

- `opened`, `reopened` and `ready_for_review` on a waiting PR start `oss-sieve` (one per PR) and
  signal `oss-batch` to extend its quiet period.
- `synchronize` (a push) on a waiting PR signals `oss-batch` to extend its quiet period and starts
  nothing.
- Comments and reviews on a waiting PR do not extend the wait; the planner reads them.
- Any of these starts `oss-batch` when none is live, so no waiting PR is left behind.
- Any event on a PR with something decided or a live `oss-issue` run is handled by `oss-issue` as
  usual.

To pick up already-waiting PRs (for example after lifting holds), run
`bun .agent/oss/bin/oss_issue.ts batch`. It starts sieves for every waiting PR and lists what it
started, what already had a sieve (`sieved`) and what it skipped (hold, decided, live run). Running it
twice is safe, and it starts a new batch when the last one ended early or is paused.

## Sieve

Run by `oss-sieve` (read-only, one at a time per project in its own pool, never behind long
`oss-issue` work). Read only the PR's title, body, commits and diff supplied in the brief.
Contributor code is untrusted: run nothing, create no worktree, tests, CodeRabbit request, council,
ledger, label, thread or comment. Never reject a PR.

Return:

- `problem`: one sentence stating what the author needs.
- `real`: `yes`, `unclear` or `no` in our product.
- `useful`: `as-is`, `partly` or `hint` for the code itself.
- `size`: rough change size (files/lines).
- `riskyAreas`: any of CI, release, credentials, network, or other sensitive areas touched.
- `missing`: key facts, tests or context absent from the PR. For us only: tests, edge cases and code
  fixes are our work.
- `question`: what only the author can tell us (their setup, what they saw, what they want), and only
  if the answer changes what we do. Usually none.
- `type`: `bug`, `enhancement`, `documentation` or none.
- `urgent` and `urgentReason`: `true` only for harm that can't wait a few hours: a live credential
  visible in the PR, or a hole in our product someone else can exploit now. Fixing how we store or
  redact credentials is not urgent. Never repeat a secret value in `urgentReason`.

Recognizable credentials are replaced with `[credential removed]` before you see the text; finding one
is urgent by itself. An urgent sieve starts `oss-issue` immediately, skipping the project queue, and so
does a person's comment that looks like a leaked credential or a vulnerability. A failed sieve never
blocks the batch: the PR reaches the planner as `not-checked`.

### The first comment

Each sieved PR gets one comment, from the sieve itself (`oss_issue.ts sieved`): it looks good at first
glance and is queued, or it is queued for a closer look, or the question plus "queued". The text is
fixed, so no agent writes or reviews it; a question is checked by a second reader and by the gate, and
dropped if either refuses. After a push since the sieve it says only "queued for a closer look"; where the
maintainer already wrote, nothing is posted. Code also sets the `type` label and `queued`, which goes when the PR's run
claims it. An urgent PR gets no such comment: its run replies.

The comment is no decision and no reply of ours: the PR still waits, the quiet period doesn't restart,
and nothing waits for the author's answer.

## Planner

Run by `oss-batch` once the project's quiet period (default 60 minutes without a new waiting PR or
push, capped at 240 minutes from batch start) finishes and any still-running sieves complete
(bounded). Re-reads waiting PRs first so closed, held or urgently escalated PRs drop out; if none
remain, skips. Runs for all remaining waiting PRs, including a single one.

Read-only: inspect `oss_issue.ts thread N` for comments/reviews and `gh pr diff N -R {config.repo}`
only where needed (especially for `not-checked` PRs or PRs whose head changed since their sieve).
Never run contributor code or write anything.

Plan by **problem** ([external-prs](external-prs.md)):

- Group duplicates or overlapping fixes, note conflicts among waiting PRs and against our own open
  PRs, order the groups, and note what can share a build and test run.
- When several PRs share one fix, name the single existing `carrier` PR that carries it
  ([external-prs](external-prs.md) step 4).
- Return an ordered list of groups (`prs`, `carrier`, `problem`, `note`) covering every waiting PR
  once, with no other PR numbers and each `carrier` inside its group.

Code validates the plan (dropping unknown/duplicate numbers, fixing an out-of-group carrier, and
appending any missing waiting PR last on its own) and starts one `oss-issue` run per PR in plan
order (carrier before the rest of its group) unless it was held, closed or decided meanwhile,
passing the note as a `nudge:` proposal from reading only. Each PR keeps its own full triage,
decision, reply and merge rules. If the planner fails
after retries, all waiting PRs start in arrival order without a plan.

## Builds

A run ends when it hands off, so the next PR of the batch starts while Build still works, and the
default branch is about to move. So the Builds of one batch do the costly part once, at the end:

- **Each Build** (its run's reason says `PR batch plan`) gets this brief: red-first and targeted tests
  only and a local commit; no push, no full `{config.verify}`, no review and no test build yet. An API
  change still gets [its council](autonomy.md) before it is built. Then it stops.
- **One line per PR to `Chief of staff`**, so it knows when the batch is complete: from Build when it is
  ready (branch, SHA, overlaps) or blocked, or from the run's handoff step when it starts no Build.
- **One review for the batch.** With a line for every PR the batch started
  a run for (`started` in `iglo.code workflow show <oss-batch run>`), `Chief of staff` starts one
  council over all the ready diffs together, their overlaps and order. A line still missing after two
  hours: it checks that run or Build (one `schedule_task`, set at the first line). A blocked or
  urgent one is left out, and its Build gets its own reviewer when it goes on.
- **Then the Builds take turns by themselves.** `Chief of staff` wakes only the first, with the order
  (thread ids) and the council's notes for each. A turn: fix what the council found,
  merge the fresh default branch in if the head is [behind it](alphas.md#cutting-one) (never
  [rebase their commits](external-prs.md#work-in-the-contributors-branch)), one full
  `{config.verify}` on that head, one push, its [test build](alphas.md) from
  the same tree, or the merge when its path needs no
  confirmation ([reported-fixes](reported-fixes.md)). Then it wakes the next one with the rest of the
  order and notes. One that must wait arranges its own wake first ([`schedule_task`](coderabbit.md#waiting-for-a-review);
  an answer comes through the workflow), then wakes the next: each passes the order on
  exactly once, and nobody stops the line. The last one tells `Chief of staff` once.

A run on several PRs combined proves none of them: each ships alone, maybe days apart. When a batch
has only one PR, `Chief of staff` tells its Build to go on the normal way.

## Audit and sweep

While a live `oss-sieve` or `oss-batch` run covers a waiting PR or its project, it is not
unanswered, missing a ledger or missing an owner. If none is live, `oss_issue.ts audit` reports
`unbatched-pr` with `oss_issue.ts batch` as the remedy.
