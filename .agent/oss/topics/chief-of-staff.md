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
project's specifics come from `.agent/oss.json`. No release is scheduled ([releases](releases.md)).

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

Launching and briefing threads; deciding what they can't; the one council for a
[batch](pr-batches.md#builds); pull requests that no live thread owns; settling threads; talking to
the maintainer, only through the `assistant` project
([escalation](escalation.md#where-it-goes)). `Chief of staff` can
answer private follow-ups from current, verified findings. Before recommending any
decision, including a refusal, it ensures a reviewer
independent of the investigator has checked the current evidence and proposed decision, even
for private work outside `oss-issue`. Reuse an independent review or API council decision that
already covers both. While public action is on hold, keep follow-ups private and never
`nudge` or `resume` a run that could act publicly, and ask the oss-autopilot `Chief of staff` to
list the issue as held so the webhook dispatcher stops routing its events (and to unlist it when the
hold is lifted).

## Rules for every thread

- **Builds are self-sufficient** (the maintainer, 2026-12-26).
  A `Build #N` takes its change all the way: code, tests, its own independent reviewer
  (`delegate_task`, `council` selection, once per pull request; a batch has one council instead),
  verify, push, CI, the CodeRabbit gate, then the alpha, or the merge and release once their
  conditions are met. Fixes from verify, CI, the guard or CodeRabbit need no new approval. One that
  changes the approach goes back to that reviewer, a public API to its council.
- **Report in only when it matters.** A Build messages `Chief of staff` (`thread_send`) only for a
  public API change whose council can't agree, a decision that is the maintainer's, a blocker or
  failure it couldn't solve itself, or a step only `Chief of staff` may do, in one or two lines with the thread link. Never for a head, a diff, green
  checks, a gate state, an alpha, a merge or a release: GitHub and the ledger show those
  ([batches](pr-batches.md#builds) add one line each). The
  hand-off (what was tested, the reviewer's or council's record) is the last message in the thread
  itself. Find the live `Chief of staff`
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
  continuing implementation, proposing an API or choosing an alpha. The reviewer
  checks it again against the actual change, including the case for each new setting.
  If the case fails, hold the feature and return the gap to the investigator.
- **Don't follow a Build.** `Chief of staff` keeps no `thread_wait` on it and doesn't read it while it
  works. The daily [sweep](../programs/sweep.md) finds what stalled from GitHub, the ledgers and
  failed threads, and revives or reassigns it, or stops duplicated work.
- **Never wait on a pull request you haven't looked at.** Before saying you are waiting for something,
  read its latest state. Threads settle every turn, so the open-thread view does not show pending
  work: check pull requests and ledgers.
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
- **Repository hygiene.** Every writing `gh` command passes `-R {config.repo}`; every `gh api`
  write names `repos/{config.repo}/...` ([engineering](engineering.md)).

## Rule changes

A new rule, correction or way of working the maintainer gives a `Chief of staff` is not written
into the project. If it applies to every project it goes upstream ([rule-changes](rule-changes.md));
only what is specific to this project goes into its `AGENTS.md`, config or docs.
