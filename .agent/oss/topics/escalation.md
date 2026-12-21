# Escalation to the maintainer

The maintainer is not in the daily loop. Only `Chief of staff` (and the weekly retro's report)
writes to the maintainer, **never on GitHub**. Everyone else hands the question to `Chief of
staff`.

## Where it goes

The maintainer reads only the iglo.code project `assistant`: not the project threads, not even
`Chief of staff`. Anything meant for them (an escalation, a question, a one-line notice such as a
security floor raise) goes by `thread_send` to the inbox thread named in
`~/.local/state/oss-autopilot/maintainer.json` on this machine (`{"environmentId": "...",
"threadId": "..."}`); a question left in a project thread is never seen. The message starts with
the project and the item, carries the link of this project's live `Chief of staff` thread
(`thread_list`, `settled: false`, `titleContains: "Chief of staff"`; never the daily sweep's,
which settles) and asks for the answer to come back there (`thread_send`). A missing or unreadable
file: the item waits, and every sweep report repeats it as drift until the file is fixed.

## What goes to the maintainer

- **Bucket 3** ([autonomy](autonomy.md)): breaking changes and major versions, drastic UX changes,
  quality risks, and API questions the council could not settle. Build or propose it, then stop.
- **A fix waiting on a silent user**, once per alpha or release, 7 days after the one reminder
  ([comms](comms.md)): the issue, the alpha or release, the fix's pull request, the options and a
  recommendation. For an alpha: merge on the maintainer's word, keep waiting, or drop it. For a
  released fix awaiting confirmation: close it as fixed, or keep waiting.
- **A released version that breaks many users** while nobody confirms the fix: at once, without
  waiting for reminders.
- **Open issues only the maintainer can close or keep**: out-of-scope (`wontfix`) requests that were
  answered, and issues nothing can move further (no reply, no reproduction, a dropped fix). Listed
  once each, with the reason it is open, the days since the last activity and a recommendation;
  listed again only when something changed on it.
- **npm cleanup agents cannot do** ([pruning](pruning.md), [npm](../channels/npm.md)): the exact
  commands to run.
- Anything the project's `AGENTS.md` names as the maintainer's (for example a 1.0.0 gate).

Not escalations: routine merges, opt-in options, releases, security floor raises (one line
afterwards), and anything this playbook lets agents decide.

## How it reads

Short, so the maintainer can decide in a minute:

- the problem and the change in one paragraph written for a user, not a diff summary;
- what it looks like before and after, when it is visual (screenshots or a short recording, shown
  with the chat's visualization tools; never posted on GitHub);
- the risk or trade-off that made it an escalation, the alternatives, and your recommendation;
- what is proven (tests and checks on the head) and what is not;
- **one question** the maintainer can answer yes or no, or by picking an option.

Ask once per item. Meanwhile nothing waiting on the answer is merged, closed or released on the
assumption of a yes; the maintainer may answer or decide at any time.
