# When an issue closes

An issue closes when its reporter confirms, or when the maintainer decides. The maintainer may close
anything. An agent closes an issue in only these cases, each with a new short marked comment, never
silently, and only through the gate script (`oss_issue.ts close` or `final`,
[issue-ledger](issue-ledger.md)):

1. **It makes no sense here**: spam or off-topic, which includes a report about another project (label `invalid`, closed as
   `not planned`, saying why and, for another project, where it belongs); or a duplicate (link the
   original, label `duplicate`, closed as a duplicate / `not planned`).
2. **The reporter confirmed it is solved** (or the maintainer closes it): an
   answer or workaround once they say it worked; a code fix once they confirmed it **and** it
   shipped in a stable release. The closing comment is the [final comment](final-comment.md).

## Nothing else closes an issue

- No timed or automatic closing, and no workflow that closes or marks issues stale.
- Not for no reply, no reproduction, waiting for information, `awaiting-confirmation`, an alpha or a
  shipped fix nobody confirmed, an answer nobody acknowledged, or a dropped fix.
- Not because a test proves the fix: a named test allows firmer wording, never closing.
- Not after an alpha: a confirmed fix stays open until the stable release that carries it.
- Not for being out of scope: label it `wontfix`, answer why, leave it open (the maintainer closes it
  when they choose; it is not sent to them).
- The reminder and the escalation after it never close anything.

Closing a pull request is not covered by these rules.

## Never auto-close from a pull request or commit

`Fixes #N`, `Closes #N`, `Resolves #N` and every other form, in any case, close the issue on merge,
and GitHub reads prose too ("merging this closed #130" counts). Agents write `Refs #N` in pull
request titles and bodies, commit messages and squash-merge messages. After opening a pull request
and before every merge, `bun .agent/oss/bin/oss_check.ts --pr <n> --message-file <squash
message>` passes: it fails on a closing keyword in the title, body, commits or squash message and on
any issue GitHub links to close. A reviewer rewrites each keyword to `Refs #N` before merging.

## Earlier closures

- Issues closed before **2026-12-13** stay as they are: agents don't reopen or re-audit them, unless
  the reporter replies that it still doesn't work; then reopen it and triage it as a live report.
- An issue an agent or a merge closed against these rules on or after 2026-12-13 is reopened by its
  workflow (the sweep nudges it) with a short, honest reply saying what is confirmed, what is not
  and what we need, unless its reporter asked for it to be closed. The daily sweep checks for these.
- Any closed issue whose reporter says the problem is back on the version that fixed it is reopened
  and handled as a live report.
