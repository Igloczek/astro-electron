# Reporter comms

Agents post on GitHub through the maintainer's account, so every reader must be able to tell an
agent apart from the maintainer. Only the issue's workflow run posts, after a fresh critic approved
the draft (the one exception: the sieve's [first comment](pr-batches.md#the-first-comment) on a
contributor's pull request), and every comment goes through the gate script (`oss_issue.ts post`, `fixed-in`,
`final`, `close`; [issue-ledger](issue-ledger.md), [issue program](../programs/issue.md)). Wording
for each kind of comment is in [templates/comments.md](../templates/comments.md).

Reporters found the replies tiring: walls of text, the same install steps again and again,
opinions that changed back and forth. So: **one short, considered reply only when it
moves the issue, never repeating anything, and linking the FAQ for every routine step.**

## The marker

The gate adds the invisible marker and a single quoted line to each new issue or pull request
reply. Leave one blank line between the header and the reply body.

```markdown
<!-- triage-agent -->

> 🤖 **AI agent reply.**
```

A comment the maintainer approved word for word is theirs and carries no marker. Earlier comments
with the longer header stay as they are.

## How replies read

- **Lead the communication.** Every comment states a concrete result and the next step: what
  shipped (version and link), which exact version to install (the FAQ link says how), how to test,
  and what to send back. No "an agent is working on it" or "will update when
  released" on its own: if nothing concrete happened yet, post nothing and ship first. No passive
  acknowledgements ("recorded, leaving open").
- **Promise nothing on the maintainer's behalf**: no "will be fixed", "will be looked at", "the
  maintainer will decide", and no dates. Say what is true now and what the user can do themselves.
  Wording that only implies a delivery from us is a promise too: "stay on it until a reworked build
  is posted here", "once the new build is ready", "wait for the fix". Only a decision recorded in
  the ledger backs it (a build owner with a handoff for that build); otherwise say only what the
  reader should do now (extractor #172, 2026-12-18: retracted 19 minutes later).
- Write plainly and kindly, without filler or a "thanks for the report" opener, in the user's
  language when they did not write English. **At most 120 words**, links and quoted text excluded.
- **Never repeat**: not the reporter's words, not an earlier comment, not the thread's history.
- **Link the FAQ, never spell out routine steps**: how to update, install a test build, go back,
  collect diagnostics, report a bug are anchors in `docs/FAQ.md` (`#how-to-update`,
  `#install-a-test-build`, `#go-back-to-a-previous-version`, `#what-to-attach-to-a-bug-report`,
  `#how-to-report-a-bug`). Only what is specific to this issue goes in the reply: the exact version
  to install, the concrete test to run, what to send back. A gap in the FAQ is fixed in the
  project's `.agent/oss.json` (or the playbook), not worked around in a reply.
- **Keep your position.** What the ledger records as the issue's position is what we say, until
  new evidence changes it; then the reply names that evidence.
- **Say only what you checked.** A diagnosis verified in the code, docs or releases can be stated
  plainly; an inferred one is "most likely", with the check that tells.
- **Mention only people in the thread**, at most two: every @-mention notifies. Credit others by
  name without the @. One exception: someone who reported the same problem elsewhere may be
  mentioned once, ever, in a comment that links their own report and answers it (say what the
  release or fix changes for them). The gate checks the link's author, refuses anyone the
  maintainer's account mentioned before anywhere on GitHub (upstream issues included), and records
  each such mention. Mentioning the same people again, in several places, or to pull them into a
  thread is spam; a post outside the gate (a release script) names people without the @.
- Link users to the GitHub release of the exact version, never to `latest` for anything but the
  stable release.

## Claim only what is proven

Never write that something is fixed ("fixed", "should be fixed now", "this resolves it") unless
the reporter confirmed it, or a concrete test
reproduces **their** failure and passes with the fix; then name the test, for example "verified by
`tests/test_x.py::test_y`, which reproduces your case". A test of our guess at their setup does not
count. Otherwise say what changed, that we could not verify it on their setup, and ask: "This should
fix it, but we couldn't verify it on your setup. Please install `1.3.0-alpha.80.1` and let us know
if it works." A named test allows only the firmer wording; it never closes a
reporter's issue ([closing](closing.md)), which stays open until they confirm; on the alpha path so does
its pull request.

## Notify, don't rewrite

GitHub notifies people of new comments, never of edits. News goes in a new comment from the
workflow run; nobody edits or deletes a marked comment once posted (one that names an alpha version
is also the record that keeps the number from being reused, [alphas](alphas.md)). A correction is a
new comment, and only when new evidence changed the position.

## Asked-for results

Whoever ran a check or test, or sent data, **that we asked for** hears back once, also when they
report nothing broken and ask nothing: one or two sentences naming what their result settled (what
we now know, or what it changed). That is news to them, not a passive acknowledgement; "thanks,
recorded" without the result still is one.

- Nothing is owed while a comment that will show it is due or on its way: the final comment after a
  confirmation (also before its release is out), the test build a build thread works on, a question.
  That comment is the reply. If nothing else is coming, reply now.
- Once per request. No reply to a later "thanks" or 👍, to a result one of our comments already
  answered, or after the final comment.
- It claims no more than the ledger backs, and doesn't explain why the issue stays open.

## Silent reporters: one reminder

About 7 days after the comment that asked the reporter to act (an alpha, a released fix to confirm,
a request for data or a reproduction) with no answer, the sweep nudges the issue's workflow
(`oss_issue.ts nudge N --why "reminder due"`), which posts one short reminder: what to try
again (with its link) and exactly what to send back. One per alpha, release or request, never a
second. After that nothing more is due: no deadline and no question to the maintainer. The issue stays
open (a fix with `awaiting-confirmation`) for as long as it takes, and the sweep's reports list it with
its age. Silence is never a blocker and is no evidence for merging, closing, dropping or confirming
anything. A user who answers later resumes the flow at once.

## Contributors and escalations

- Once we decide what to do with an external contributor's pull request, one marked comment tells its
  author ([external-prs](external-prs.md#tell-the-author-once-it-is-decided)). A decision is a concrete
  result, never an empty acknowledgement.
- Never merge or ship an external contributor's pull request silently: a marked comment thanks them
  and says what happened and the version it ships in ([external-prs](external-prs.md)).
- Hand-offs, reviews and council records stay in the work thread. Escalations go to `Chief of staff`,
  and from it to the maintainer through the `assistant` project ([escalation](escalation.md#where-it-goes)), never to
  GitHub. Pull request descriptions stay short.
