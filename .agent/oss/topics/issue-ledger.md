# Definition of done: the issue ledger and the gate

Agents kept posting "fixed", "done" and "the release is live" and retracting it minutes later. In
one case an issue about one vacuum's map upload collected five separate problems, each with its own
"fixed in" comment; when the reporter confirmed the latest sub-fix on another vacuum, an agent
posted the final comment, asked for a star and closed the issue, and reopened it 31 seconds later
because the problem in the title was still unconfirmed. Prose rules did not stop it, so the rules
below are enforced by a script: `.agent/oss/bin/oss_issue.ts`.

## One issue = one problem

The issue is about the problem its reporter opened it for. When a thread surfaces a distinct new
bug (a regression, a different device's failure, a side finding), open a **separate issue** for it,
linked both ways and crediting the reporter (the issue workflow does it with `oss_issue.ts split`,
which marks the item moved and starts the new issue's ledger), and continue there. Each keeps
an acceptance check for its own problem only (`split --acceptance --parent-acceptance`). Never stack another fix and another "fixed in"
comment onto the original issue.

## The ledger

Every issue an agent works on has a ledger, created at triage (`oss_issue.ts init N`) and stored in
the project's own repository on the ref `refs/oss-state/issues` (`.agent/state/issues/N.json`; a ref,
not a branch, so writing it runs no CI). It records:

- **the original problem**, in the reporter's terms, from the title and body;
- **the acceptance check**: what the reporter must observe for it to be solved;
- **the reporter** (the only one whose word confirms), and any user who said in the thread they
  have the same problem (`affected`, with that comment);
- **each item's status**: `open` → `fix-in-build <version>` → `test-passing <test>` →
  `reporter-confirmed <comment URL + their exact words>`; or `moved <issue>` / `dropped <reason>`;
- **the fix commit**: the merged commit on the default branch that carries the fix (`item commit
  original --sha`, recorded by whoever merges, else by `final` from a merged `Refs #N` pull request).
  "Fixed in" and the final comment name a release only if it contains it, once per release;
- **the positions** taken on the issue, each with its evidence; a new position that replaces an
  earlier one is refused without `--new-evidence`;
- **the owner**: the workflow run that writes to the issue now, every comment the gate posted, and
  **flags** (a refused gate, a reply the critic rejected) for the sweep ([records](ledger-records.md)).

**Every agent touching the issue reads its ledger first** (`oss_issue.ts show N`) and updates it
as things happen: the fix in an alpha or release, the test that reproduces the reporter's case, the
reporter's confirmation (the script checks the quote and its author).

## Single writer

Only the issue's `oss-issue` workflow run writes to GitHub: it holds the issue's lock, claims the
ledger (`snapshot --as workflow:<run>`), and every writing command checks with the iglo.code server
that the run is live and about this issue, and that the step it is running now is the code step
for that command (`post`, `final`, `fixed-in`, `split-<i>`): an agent's own step never is.
The run's agents use `workflow:<run>/agent`: it updates the ledger and never writes to GitHub. Every
posted body (and split issue) carries a per-run tag with the hash of its text, which the gate writes
to the ledger just before posting: a retried step finds its earlier post instead of posting again,
and anything else under the run's tag (an agent using `gh`) is refused and flagged `post-mismatch`
for the maintainer. A reopened issue's earlier close moves to `closedBefore`. Build threads, `Chief of staff` and the
sweep update the ledger and send news with `oss_issue.ts nudge N --why ...` ([issue program](../programs/issue.md));
they never post.

## The gate

All agent comments and closes on an issue go through the script; never through `gh issue comment`
or `gh issue close` directly. Every agent comment carries the marker `<!-- triage-agent -->`; it never changes
(release and prune scripts count alpha announcements by it).

- `post N --body-file F`: intermediate comments ("please test this build", questions, reminders),
  after the workflow's critic approved them. Refused when over 120 words (links and quotes
  excluded), when it spells out steps that belong in `docs/FAQ.md` instead of linking them, when the
  thread changed since the run read it, when it claims a result ("fixed", "resolved", "confirmed",
  "is live", ...) without an item that is `test-passing` (and the comment names the test) or
  `reporter-confirmed`, when it carries the final wording or a star, when it promises a date or a
  cadence, and when its @-mentions break [comms](comms.md) (at most two; outside the
  thread once, ever, linking their own report).
- `fixed-in N --release TAG`: the "Fixed in X.Y.Z, verified by `<test>`, please confirm" comment of
  the fast path and the `npm` channel. Refused unless the original problem is `test-passing` (or
  confirmed) and the tag is a published stable release. Generated from the ledger.
- `final N --release TAG` (or `--no-release` for an answer or workaround): the release-is-live,
  thanks, star and close. Refused unless the **original** problem is `reporter-confirmed`, the
  quoted confirmation is still in the thread, every other item is confirmed, moved or dropped, and
  the tag is a published stable release. Then **a fresh agent re-reads the whole thread**
  (a new `claude -p` on Claude Opus 5.5, pinned in the script, not configurable) and must answer that nothing in
  the confirming comment or after it contradicts it; anything else, including a reviewer that
  cannot run, refuses. The comment text is generated from the ledger: it quotes the reporter's
  confirmation and names exactly what was confirmed. If the thread changed during the review, it
  refuses and you run it again. The reviewer refuses while a question we asked the reporter about
  the problem is unanswered, or when the confirmation answers something other than the acceptance
  check; on a closed issue it reviews `item set ... reporter-confirmed`. If the reporter confirmed and then closed the issue themselves, `final` still posts the
  comment and closes nothing; any other closed issue is refused.
- `close N --reason spam|off-topic|duplicate`: the only other way an agent closes.

A refusal means: do not post. Fix the ledger with what is true, or wait for the reporter.

## Regression guard before any alpha or release

Before cutting an alpha or a stable release, `{config.guard}` passes on the exact commit: the
project's **real-path tests** (the code paths users hit, against recorded real responses rather than
mocks of our own helpers) and a check that **the changed code paths are covered** by tests. A
release that broke a download path nobody tested is what this prevents.

## The sweep audits it

The daily sweep runs `oss_issue.ts audit` and reports every finding: issues closed or given a final
comment without a `reporter-confirmed` original, final wording or any marked comment that did not go
through the gate, a closed ledger on an open issue (a reopen to handle) or the reverse, open issues
without a ledger, every flag (gate refusals, replies no draft of which passed the critic), a user's
comment unanswered for 2 hours (`unanswered`), a confirmed original with other items still open
(`split-due`), our latest reply promising a date (`stale-promise`), and pre-releases pruning should
have removed (`stale-prerelease`: a beta once a stable of its version or later is out, a superseded alpha, an alpha of an issue closed as not
planned or closed with the stable release that carries its fix; an alpha no comment names yet is
`unannounced-prerelease`, to announce; an unreadable one is an `audit-error`; neither is pruned),
a deleted build our latest reply links (`dead-build-link`) and a paused run (`paused-run`). `final` records in the ledger, before posting, whether it
closes the issue or the reporter already did (`finalMode`); a retried step follows it.
