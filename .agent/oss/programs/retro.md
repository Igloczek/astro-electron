# Program: weekly retro

Run by the `oss-retro` workflow in oss-autopilot, Mondays 08:00 Europe/Warsaw, over the last 7 days
of all consumer projects. Its job: find what went wrong, fix the system that let it happen, and
check that last week's fixes worked. The data was collected by `scripts/retro_collect.ts` into
`week.json` (every agent comment with its text, reopenings, releases published and deleted,
ledgers, `oss-issue` runs with critic verdicts) and `metrics.json` (this week, deltas against last
week, and last week's changes). Each retro thread (reviewer A, reviewer B, apply) settles itself at
the end of its turn (`thread_organize`, `action: "settle"`).

## review

Two reviewers work independently on the same data. Read every agent comment of the week, the
ledgers and the runs, and the projects' `Chief of staff` sweep reports (`thread_read` on each
`chiefOfStaffThread` in `week.json`, last 7 days). Look for concrete failures, each with links:

- a claim retracted or contradicted later; a position changed without new evidence; "fixed", "live"
  or a final comment before the reporter confirmed (our own issues close with `own-done`); an issue
  closed or reopened wrongly;
- walls of text, repetition, routine steps spelled out instead of the FAQ, several replies where one
  would do, a reply with nothing for the reader;
- a standing rule broken ([standing-rules](../topics/standing-rules.md)): a star ask out of place,
  an alpha merged before confirmation (per [reported-fixes](../topics/reported-fixes.md#proof-and-confirmation):
  observing the expected fix with nothing broken plus a casual "will check again later" counts as
  confirmed), a release held or a beta cut, an obsolete alpha left behind;
- a regression shipped; slow first replies or confirmations that waited on us;
- runs that posted nothing because the critic rejected every draft (was the critic right?), gate
  refusals, paused or failed runs, sweep findings nobody acted on.

For each failure: what happened (one sentence), the links, the **root cause** in the system (which
rule, check, test, FAQ entry or workflow step let it through), and the **fix** that prevents the
whole class: a playbook rule, a gate or critic check, a test, a FAQ entry, a workflow change, or a
product bug for the project's `Chief of staff`. No fix that only says "be more careful".

Also judge each of last week's changes (`metrics.json` → `lastWeekChanges`): did its failure recur,
did its metric move? `yes`, `no` or `unclear`, with why. Change no file.

## apply

1. **Verify.** Merge the two reviewers' findings; open every link and drop what the data does not
   show. A finding both reviewers made, or one you verified yourself, stands.
2. **Guardrails.** A fix may tighten or clarify; it never loosens a standing rule
   ([standing-rules](../topics/standing-rules.md) is pinned by lint). A fix that would contradict
   one is not applied: it is recorded in `retro/<date>.md` as held back.
3. **System fixes** (playbook, gate, critic, tests, FAQ template, workflow) go in **one pull request
   here** from this worktree: each change cites the failure links it prevents and the metric it
   should move. Revert last week's changes judged `no` (failure recurred, metric did not move)
   unless a standing rule requires them. `scripts/check` passes locally before the one push; the
   council reviews it as `AGENTS.md` says (one reviewer for Markdown only, two otherwise, rounds
   until they agree); merge; tag; then `git fetch origin && git switch --detach origin/main` and
   `scripts/sync.ts install`, `push --all` (sync refuses any other HEAD).
4. **Product bugs** go to the project's `Chief of staff` (`thread_send` to its
   `chiefOfStaffThread`) as a precise brief: the failure with links, what correct looks like, the
   test that should catch it, `Refs #N`.
5. **History.** The same pull request appends `metrics.json` as one line to `retro/history.jsonl`,
   with `changes`: `[{change, prevents (links), metric, expected}]`, and adds `retro/<date>.md`
   (findings, verdicts, what changed). It merges even in a week without other changes.

## report

No message to the maintainer: a retro result is never a blocker
([escalation](../topics/escalation.md)). `retro/<date>.md` is the report: what broke (with links),
what changed (pull requests), the metric deltas, what was reverted, and what the guardrails held
back. Then submit the result to the workflow.
