# The final comment: the release is live, and a star, once

Every issue a person reported ends, once solved, with one last marked comment ([our
own](closing.md#our-own-issues) get a shorter one). It is posted only after the reporter confirmed
the fix works **and** the stable release that carries it is out. Nothing is posted after it, and it
closes the issue as `completed`.

It is posted **only** by `oss_issue.ts final N --release <tag>` (`--no-release` for an answer or
workaround), which refuses unless the ledger shows the original problem `reporter-confirmed` and a
fresh reviewer agent finds nothing in the thread that contradicts it, and which generates the text
below from the ledger ([issue-ledger](issue-ledger.md)). Never write it by hand.

## When

- **After a confirmed alpha:** right after the stable release with the fix ships.
- **After a direct-path or npm release:** when the reporter confirms the "Fixed in X.Y.Z" release
  works (or the maintainer decides).
- **After an answer or workaround** (no release): when the reporter says it worked, without the
  release and update parts.
- **Never twice on one confirmation:** an issue reopened after its final is a reopen to handle, not
  a final due: `final` refuses it, and the audit lists it as `reopened-after-final`, never
  `confirmed-no-final`. A confirmation written since lets `final` close it again; otherwise it is
  the maintainer's to close ([closing](closing.md)), with the new problem split off.

## What it says

Short, generated (template in [comments](../templates/comments.md)):

1. Who confirmed, with a link to their comment and their words quoted. Only their words: never
   the ledger's acceptance check, which is ours and may hold notes or conditions they did not state.
2. **"The release with your fix is live"**, with a direct link to that exact version's release page
   (`https://github.com/{config.repo}/releases/tag/<tag>`) and a link to
   [the FAQ's update steps](../templates/FAQ.md) (`docs/FAQ.md#how-to-update`). No steps inline.
3. **The star ask, only if it applies** (below): one short, polite sentence with a direct link to
   `https://github.com/{config.repo}`.

Then close the issue as `completed`.

## The star ask

- **Only if they have not starred the repository:**
  `gh api "repos/{config.repo}/stargazers" --paginate --jq '.[].login' | grep -ix '<login>'`.
- **Only if they were never asked before in this repository**: check the agent's earlier comments
  in all their issues, pull requests and discussions.
- **Once per person per repository**, never to the maintainer or a bot.
- **Only in this final comment**: never at confirmation time, in an alpha or "Fixed in" comment, in a
  reproduction request, in a fix pull request, as a follow-up, or as a condition for help.

Why: the projects are free, and stars are their most visible public sign of quality and active
maintenance. Asking once, with the fix live, keeps the ask from getting in the way of the help.
