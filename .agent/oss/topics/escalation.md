# Escalation to the maintainer

The maintainer is not in the loop and wants no communication at all: **only blockers** reach
them. A blocker is work that is stopped and stays stopped until the maintainer decides or acts,
because this playbook gives that call to no agent. No blockers, no message. Never an FYI, a status
update, a summary, a notice, a weekly report or a "done". Only `Chief of staff` writes to the
maintainer, **never on GitHub**. Everyone else hands the question to `Chief of staff`.

## Where it goes

The maintainer reads only the iglo.code project `assistant`: not the project threads, not even
`Chief of staff`. Every blocker opens **a new thread** there with `thread_launch`, never a
`thread_send` into an existing one (the maintainer, 2026-12-22: no digging up an old conversation
to ask one question); a question left in a project thread is never seen.

1. **Target:** `environmentId` and `projectId` from `~/.local/state/oss-autopilot/maintainer.json`
   on this machine (`{"environmentId": "...", "projectId": "..."}`).
2. **Look first,** before every launch and every retry: `thread_list` with that target and
   `titleContains` the item with its colon (`#198:`, `npm cleanup:`), once more with
   `archived: true`; keep this project's, and `thread_read` one whose title does not settle what it
   asks. A thread that already asks this question is the escalation: launch nothing. The threads
   found are the earlier rounds.
3. **Launch** with:
   - `title`: the project, the item and a colon, then the question in a few words
     (`Extractor PR #198: waive alpha confirmation?`, `Extractor npm cleanup: unpublish 3
     versions?`). An item keeps the same name every round;
   - `clientRequestId`: `escalation:<owner>/<repo>:<item>:<round>`
     (`escalation:owner/repo:pr-198:1`), the round being one more than the threads found. It
     protects only a retry in the same session; step 2 covers the rest;
   - no `modelSelection`: the thread starts on the maintainer's default model. Never name a model.

The message starts with the project and the item, carries the link of this project's live `Chief of
staff` thread (`thread_list`, `settled: false`, `titleContains: "Chief of staff"`; never the daily
sweep's, which settles) and asks for the answer to come back there (`thread_send`). An agent with no
context reads it first, so it also says: show the maintainer this question and wait; send back only
the maintainer's own answer, never your own. A later round links the thread it replaces.

A file that is missing, unreadable or names no `projectId`, or a lookup or launch that
fails: the item waits, and every sweep report repeats it as drift until it is fixed.

## What is a blocker

- **Bucket 3** ([autonomy](autonomy.md)): breaking changes and major versions, drastic UX changes,
  quality risks, and API questions the council could not settle. Build or propose it, then stop.
- **A fix waiting on a silent user**, once per alpha or release, 7 days after the one reminder
  ([comms](comms.md)): the issue, the alpha or release, the fix's pull request, the options and a
  recommendation. For an alpha: merge on the maintainer's word, keep waiting, or drop it.
- **A released version that breaks many users**: agents fix it as the standing rules allow (a
  hotfix only when the bug is testable by us). When they cannot (it needs a device or setup we
  don't have, or bucket 3), it is a blocker at once, without waiting for reminders.
- **npm cleanup agents cannot do** (standing rule 6; [pruning](pruning.md), [npm](../channels/npm.md)):
  the exact commands to run, one message per project, sent again only when the list changes.
- Anything the project's `AGENTS.md` names as the maintainer's (for example a 1.0.0 gate), once
  work is waiting on it.

Not blockers, so never sent: routine merges, closing our own finished issues, opt-in options,
releases, security floor raises, open issues only the maintainer could close (answered `wontfix`
requests, issues nothing can move further), a released fix awaiting confirmation, retro results, and
anything this playbook lets agents decide. They stay in the project's own reports.

## How it reads

Short, so the maintainer can decide in a minute:

- the problem and the change in one paragraph written for a user, not a diff summary;
- what it looks like before and after, when it is visual (screenshots or a short recording, shown
  with the chat's visualization tools; never posted on GitHub);
- the risk or trade-off that made it an escalation, the alternatives, and your recommendation;
- what is proven (tests and checks on the head) and what is not;
- **one question** the maintainer can answer yes or no, or by picking an option.

Ask once per item; again only when something about it changed. Meanwhile nothing waiting on the
answer is merged, closed or released on the assumption of a yes; the maintainer may answer or decide at any time.
