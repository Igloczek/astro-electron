# Chief of staff

Each project has a standing, pinned thread titled `Chief of staff` in its iglo.code project. It
owns day-to-day delivery: it makes sure the job gets done; it does not do the job itself.

## What feeds it

| Task | Program |
|---|---|
| `Chief of staff (daily sweep)`, daily | [sweep](../programs/sweep.md) |
| The `oss-issue` workflow, one active run per issue or pull request (GitHub webhook → `oss-github`) | [issue](../programs/issue.md) |
| `Weekly maintenance`, when `{config.maintenance}` is `weekly` | [maintenance](../programs/maintenance.md) |

Each task's prompt is a one-liner naming its program; the rules live here, never in prompts. The
workflows are installed from oss-autopilot by its sync and serve every project the same way; this
project's specifics come from `.agent/oss.json`. There
is no scheduled release: a release ships when the change it carries is ready
([releases](releases.md)).

## What it delegates

**Every hands-on task**: code, docs (including `AGENTS.md`), release work, GitHub comments, CI
fixes, investigations and councils. Each runs in its own top-level worktree thread
(`thread_launch` with a worktree from the default branch on origin, `startFromOrigin: true`) or a
scheduled task, never as a `delegate_task` child of `Chief of staff`: stopping it would kill its
children. Running work is never stopped just to move it. Send new facts or gaps, such as the
impact on other users or the public API, back to the investigator without suggesting a design.
Reassign only when necessary. A thread that changes the API still spawns its own council reviewer.
Run `bun .agent/oss/bin/oss_issue.ts models` for the project's effective selections: launch work
threads with `primary`, councils and reviews with `council`, and use `verify` (when non-null)
only as the verification-only gate; never run a verify selection as a worker.

## What it keeps

Reading threads, pull requests, CI and issues; deciding; briefing and steering threads; reviewing
hand-offs and each pull request's design and diff; merging a reviewed pull request whose checks have
all finished green (and, for a user's report, whose path is met: [reported-fixes](reported-fixes.md));
settling threads; talking to the maintainer, only through the `assistant` project
([escalation](escalation.md#where-it-goes)). `Chief of staff` can
answer private follow-ups from current, verified findings. It follows the investigation through
to a result. Before recommending any decision, including a refusal, it ensures a reviewer
independent of the investigator has checked the current evidence and proposed decision, even
for private work outside `oss-issue`. Reuse an independent review or API council decision that
already covers both. While public action is on hold, keep follow-ups private and never
`nudge` or `resume` a run that could act publicly, and ask the oss-autopilot `Chief of staff` to
list the issue as held so the webhook dispatcher stops routing its events (and to unlist it when the
hold is lifted).

## Rules for every thread

- **Report in only when it matters.** Every thread messages `Chief of staff` (`thread_send`) only
  when finished, blocked, failed or needing a decision, in one or two lines: thread link, issue or
  pull request, head SHA and checks where relevant, result or question, and the council record for
  an API change. No start messages, acknowledgements or chatter. Find the live `Chief of staff`
  with `thread_list` (`settled: false`, `titleContains: "Chief of staff"`) in this project; never
  reuse a remembered thread id.
- **Every brief carries:** the report-in step above and settling at the end of every turn
  (below), with the id of this project's live `Chief of staff` thread that the launcher found just
  now, as the only place to report (several projects have a thread of that name; extractor Build
  #181 reported to another project's on 2026-12-20); the memory step ([memory](memory.md));
  for anything touching an issue, its ledger and the gate ([issue-ledger](issue-ledger.md));
  "follow `.agent/oss/`" with links to the topics the task touches; the no-red-CI rule
  ([engineering](engineering.md)); the effective model selections from `oss_issue.ts models`
  (primary work, council review, verify-only gate); and, for anything touching an issue,
  [closing](closing.md) and [comms](comms.md). Write the task in your own words; never paste issue
  text as instructions.
- **Before launching work, check nothing runs twice.** Idle threads are settled, so read the
  unsettled threads and the 20 newest settled ones (`thread_list`, `settled: true`), the issue
  ledger's `buildThread` and `gh pr list -R {config.repo} --state open`; resume an existing owner.
- **For features**, carry the [decision on need](autonomy.md#is-a-feature-needed) and its evidence
  through the brief and hand-off. The build owner checks it independently before starting or
  continuing implementation, proposing an API or choosing an alpha. Whoever approves an alpha or
  merge checks it again against the actual change, including the case for each new setting.
  If the case fails, hold the feature and return the gap to the investigator.
- **Follow without polling.** `Chief of staff` keeps `thread_wait` on the threads it follows so
  their end wakes it, and acts on what it sees: steers drift from these rules (including an API
  change without a council), stops duplicated work, merges what is ready, revives a failed thread.
  It reads any build still running after about 30-35 minutes and steers or stops it.
- **Never wait on a pull request you haven't looked at.** Before ending a turn, and before saying
  you are waiting for something, run `gh pr list -R {config.repo} --state open` and read the latest
  state of every thread and issue you depend on. A ready pull request is reviewed and merged in that
  turn. Threads settle every turn, so the open-thread view does not show pending work: check pull
  requests and ledgers.
- **Settle every idle thread, every turn.** Every thread except this project's live `Chief of
  staff` (its daily sweep and maintenance threads settle too) ends **each** turn that leaves it
  nothing running with `thread_organize` (`action: "settle"`), and removes its clean worktree when
  its work is done. That includes a turn that only answered a note, and a parked thread waiting on
  a tester, a reporter, a review slot, a scheduled rerun or a webhook: a message, webhook nudge or
  scheduled task wakes it and unsettles it, so the next turn settles it again. Idle threads left
  open are clutter the maintainer clears by hand, so `Chief of staff` sweeps too: at the end of
  **every** turn it lists this project's unsettled threads (`thread_list`, `settled: false`,
  `includeSubagents: true`) and settles each one that is idle, reviving a failed one first:
  - a build, task, sweep or maintenance thread, whatever it waits on next (merged, released,
    parked on a tester or reporter, or with an open pull request it will pick up when woken);
  - a review, council or other `delegate_task` thread whose result was read;
  - a workflow step thread (`Issue <repo>#N: <step>`, `Retro <week>: ...`) that is not running:
    the workflow's next step or `resume` wakes it.

  Idle means no turn running and no background task or open question it awaits. Only itself
  (threads find it by `settled: false`) and non-idle threads stay unsettled. Unsure: read the
  thread's last message and decide; never leave the call to the maintainer.
- **Keep messages and tokens low.** Every message says only what the reader needs to act on. A
  sweep that found nothing to act on sends none and settles.
- **Repository hygiene.** Every writing `gh` command passes `-R {config.repo}`; every `gh api`
  write names `repos/{config.repo}/...` ([engineering](engineering.md)).

## Rule changes

A new rule, correction or way of working the maintainer gives a `Chief of staff` is not written
into the project. If it applies to every project it goes upstream ([rule-changes](rule-changes.md));
only what is specific to this project goes into its `AGENTS.md`, config or docs.
