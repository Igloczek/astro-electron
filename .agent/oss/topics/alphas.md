# Alphas from unmerged branches

An alpha is a test build for one user's report, built from the fix's **unmerged** branch, so the
reporter can try it on their own setup before anything merges. Every reported fix gets one unless it
takes the direct path ([reported-fixes](reported-fixes.md)).
Alphas exist only on channels with `alphas: true` in their profile (`ha`, `py-asset`); the `npm`
channel has none. There are no betas: the default branch is only ever released as stable
([releases](releases.md)).

## Version

`X.Y.Z-alpha.<issue>.<n>`, tagged `{config.tagPrefix}X.Y.Z-alpha.<issue>.<n>`, for example
`1.2.0-alpha.60.1`, then `1.2.0-alpha.60.2`.

- `X.Y.Z` is the version the fix would ship as: the next version after the latest stable release
  under the channel's numbering (the channel profile says which). Open pre-releases never decide
  the stable version.
- `<issue>` is the issue number, or the pull request number when the report is the pull request
  itself (it must be open).
- `<n>` counts that issue's alphas from 1 and only it grows for a later build. It never restarts,
  not when `X.Y.Z` moves after a new stable release (`1.3.0-alpha.80.2`, then `1.4.0-alpha.80.3`),
  and not when earlier alphas were deleted. The next `<n>` comes after every number still tagged for
  the issue **and** every number a marked agent comment on the issue names, so a deleted alpha's
  number never comes back. Never edit or delete those comments.
- Alphas of different issues have no order. Semver sorts the dot-separated numbers numerically
  (`.10` after `.2`).

## Cutting one

- **Review first.** The pull request has had its one independent review as for a merge (the Build's
  reviewer or the batch council), API changes have their council, and its checks are green. The
  Build then cuts the alpha without asking anyone.
  An alpha is no way around the council. The CodeRabbit gate ([coderabbit](coderabbit.md)) is
  `ready` on the exact head the alpha is cut from: every review fix pushed after an announced alpha
  means another build, another deletion and another public comment for a tester who has not tried
  the first (extractor PR #68, 2026-12-18: three alphas in nine hours).
- **From a branch in this repository, up to date with the default branch**, whose release tooling
  is the default branch's: changes to release workflows and scripts go to the default branch first.
  A playbook sync or the daily installs chart alone doesn't put it behind: when, after
  `git fetch origin`, `git diff --name-only --no-renames HEAD...origin/<default branch>` lists only
  `.agent/oss/` files, `docs/media/installs-light.svg` and `docs/media/installs-dark.svg`, and the
  release run neither executes nor packages any of them, cut the alpha from the reviewed head.
  Merging them in would only cost another review.
- **For an external contributor's pull request, from a temporary branch**: our changes go into
  [their branch, or our replacement when we can't push](external-prs.md#work-in-the-contributors-branch),
  then the exact reviewed head is pushed here,
  `git push origin <head sha>:refs/heads/alpha/<issue>`. That branch has the same
  commits, no pull request of its own, and nothing is ever added to it. Never push or tag a head
  whose diff touches workflows or release tooling. The release run executes the rest with a write
  token: read every change to dependencies, lockfiles, install scripts and build or test
  configuration (`conftest.py`) for that. Delete the branch once the alpha is published and
  every check on it has finished: the tag keeps the commits. The next alpha pushes it anew. Theirs (or
  the replacement) is the pull request that merges.
- **An alpha changes no file**: no version bump and no changelog section on the branch, so merging
  the fix leaves nothing to undo. The version comes from the tag.
- Run `{config.verify}` and the regression guard `{config.guard}` ([issue-ledger](issue-ledger.md))
  on the exact head, check the tag is free (`git ls-remote --tags origin
  <tag>`), then cut it with `{config.alpha.command}`: push the tag by name and publish a GitHub
  **pre-release that is never Latest** (`--prerelease --latest=false`). Check the published asset
  carries the change and the alpha's version.
- If an alpha's release run fails, bring the branch up to date and cut the next `<n>`: the failed
  tag counts, is never moved and its number is never reused.
- An alpha that changes stored state, files or remote data says in its comment whether going back
  to the latest stable release is safe, checked.

## Several models in one pull request

A pull request or issue that adds support for several independent models gets one acceptance check
per model, each confirmed by an owner of that model. When one is confirmed and another is not, the
unconfirmed model is split into its own issue and branch, and the confirmed one merges and ships
([standing rule 5](standing-rules.md)): one model's confirmation is never held for an owner of
another nobody is testing (extractor PR #28, 2026-12-15: the Jonr P20 half confirmed, held for an
sdj60 owner).

## Announcing it

Record it in the ledger (`item set original --status fix-in-build --version <version>`) and run
`oss_issue.ts nudge N --why "test build <version> is out"`: the issue workflow posts the request
(template in [comments](../templates/comments.md)): the claims wording from [comms](comms.md), the
version, the pre-release's own page, a link to the FAQ's [test build
steps](../templates/FAQ.md) (`docs/FAQ.md#install-a-test-build`), and exactly what to test and
report back. Label the issue `awaiting-confirmation`. The comment always names the version: it keeps
the number on record once the release is deleted.

## After it is out

- **One untested build at a time.** While the reporter has not answered the announced alpha, cut a
  newer one only when it is broken or lacks what they need to test, and say which in the comment;
  other changes wait for their answer.
- **A newer alpha** gets its own new comment with its own page and link, saying the previous one is
  no longer available (superseded alphas are deleted: [pruning](pruning.md)), unless the reporter
  says they are still testing the older one.
- **A new stable release does not rebuild an open pull request's alpha.** It stays as is, so testers
  are not chased with builds nobody asked for. A fresh alpha (rebased on
  the latest stable or with it merged in, the next
  `<n>`) is built only when the fix changes, a tester or the maintainer asks for one, the default
  branch fixed a regression the alpha still carries, or a reporter comment posted after a stable
  that sorts above the alpha came out says they still run it ([pruning](pruning.md)).
  For tester requests and reports of continued use, wait for the issue workflow's reviewed
  handoff before directing or starting that build. Nudge it if the report is unattended.
- **Confirmed:** the pull request merges (the code that merges is the code confirmed:
  [reported-fixes](reported-fixes.md)), the merge commit goes in the ledger (`oss_issue.ts item <N>
  commit original --sha <merge commit>`), and the stable release is cut at once; its alphas are
  pruned.
- **Abandoned or closed fix:** the build nudges the pull request's workflow (`oss_issue.ts nudge
  <PR> --why "fix dropped"`), whose reply tells testers to go back to the latest stable release
  (FAQ link); then the pull request is closed and its alphas are pruned.
- The daily sweep lists every open alpha with its issue, version, the date it was announced and
  whether the reminder went out ([sweep](../programs/sweep.md)).
