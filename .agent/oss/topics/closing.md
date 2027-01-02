# When an issue closes

An issue closes when its reporter confirms, when the maintainer decides, or, if agents opened it
themselves, when its work is done. The maintainer may close anything. An agent closes an issue in
only these cases, each with a new short marked comment, never silently, and only through the gate
script (`oss_issue.ts close`, `final` or `own-done`, [issue-ledger](issue-ledger.md)):

1. **It makes no sense here**: spam or off-topic, which includes a report about another project (label `invalid`, closed as
   `not planned`, saying why and, for another project, where it belongs); or a duplicate (link the
   original, label `duplicate`, closed as a duplicate / `not planned`).
2. **The reporter confirmed it is solved** (or the maintainer closes it): an
   answer or workaround once they say it worked; a code fix once they confirmed it **and** it
   shipped in a stable release. The closing comment is the [final comment](final-comment.md).
3. **It is our own and it is done** (below).

## Our own issues

Agents own the issues they opened themselves (the maintainer, 2026-12-24) and close them without
asking anyone, with `own-done`.

**Ours** means an agent opened it and no person reported the problem. Agents post from the
maintainer's account and split users' problems into new issues, so neither the author, the agent
marker nor "reported by @X" in a split settles it: look for a person who had this problem. `Chief of
staff` (its sweep included) records it: `oss_issue.ts own N --as WHO --evidence "<where an agent
found it, with a link>"` (`--undo` takes it back). Not ours, so they wait for a person (if our side opened it, the
outside user who has the problem, once [named](ledger-records.md)):

- a problem someone reported, also when we split it from their thread;
- one that only someone else's device, account or setup can show, such as "testing wanted" issues;
- one a person has since reported in the thread too: `affected` makes them its reporter
  (if `own` was recorded; otherwise `tester`).

**Done** means every item in the ledger is one of (`item N --as WHO set ID --status ...`):

- `test-passing` (`--test T`): the named test failed before the change, the merged commit is
  recorded (`item N --as WHO commit ID --sha SHA`), and the stable release that has it is out. A
  change to tests, CI or docs alone needs no release;
- `decided` (`--decision <URL>`): settled without code, or not worth doing, by a note or docs page on
  the default branch, with its commit recorded too if it also corrected something;
- for any item but `original`: moved to its own issue, or dropped with a reason.

A rare case we leave as it is doesn't block closing once it is documented: `oss_issue.ts exception N
--as WHO --text "<the case>" --documented <URL>` (`--drop --text "<the case>"` takes it back). Then `nudge N --why "own issue done"`. A fresh
reviewer checks all of this against the thread and the changes, and the gate writes one short comment:
what was done, the test, the release, the exceptions. No thanks, no star.

## Nothing else closes an issue

- No timed or automatic closing, and no workflow that closes or marks issues stale.
- Not for no reply, no reproduction, waiting for information, `awaiting-confirmation`, an alpha or a
  shipped fix nobody confirmed, an answer nobody acknowledged, or a dropped fix.
- Not because a test proves the fix of a person's report: it allows firmer wording, never closing.
- Not after an alpha: a confirmed fix stays open until the stable release that carries it.
- Not for being out of scope: label it `wontfix`, answer why, leave it open (the maintainer closes it
  when they choose; it is not sent to them).
- The reminder never closes anything, however long the silence after it.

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
