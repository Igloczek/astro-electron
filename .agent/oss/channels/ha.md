# Channel: `ha`

A Home Assistant custom integration or card, released as GitHub releases with an attached asset and
installed through Home Assistant's **Marketplace** (Home Assistant 2026.11 and later). HACS remains
only as an "or" for older Home Assistant versions the project still supports; its validation stays
in CI.

**Alphas: yes.** Installing an update means a Home Assistant restart (or a browser reload for a
card), so a fix that doesn't work costs every user a restart and the reporter another round.

## How users get versions

- In the Marketplace, ⋮ → **Install another version** lists the **last 30 GitHub releases**,
  pre-releases included and labelled, whether or not "show beta" is on. A branch or commit cannot be
  installed, only a published release.
- With "show beta" on, the update offered is the most recently **published** pre-release, and only
  when AwesomeVersion reads it as newer than the installed version. AwesomeVersion cannot order
  pre-releases of the same base version (`alpha.80.2` against `alpha.80.1`, or an alpha against a
  beta compare false both ways). So **a later alpha never arrives as an update**, and a "show beta"
  user on an older version can be offered someone else's alpha: keep temporary versions few and
  short-lived ([pruning](../topics/pruning.md)).
- Every alpha request says exactly: "⋮ → **Install another version** → pick
  `vX.Y.Z-alpha.<issue>.<n>`" (then restart Home Assistant, or reload the browser for a card),
  "Install later alphas the same way; they won't show up as updates." Going back to the latest
  stable release uses the same path with that version. Add a short prompt for the reporter's AI
  agent that only links the comment.
- A card installed by hand as a dashboard resource gets the manual fallback: edit the existing
  resource (never add a second copy), and how to revert.

## Versions

- **Every stable release bumps the minor** (`vX.Y+1.0`), whatever it contains.
- **A patch** (`vX.Y.Z+1`) is only for a hotfix ([reported-fixes](../topics/reported-fixes.md)), and
  contains only that fix.
- **A major** is for breaking changes only, and is the maintainer's call.
- An alpha takes the version its fix would ship as: `vX.Y+1.0-alpha.<issue>.<n>`, or
  `vX.Y.Z+1-alpha.<issue>.<n>` for a hotfix. Home Assistant loads such a version, and the next stable
  release is offered over it.
- Tags are `vX.Y.Z` in sequence from the latest stable release (`gh release list -R {config.repo}
  --limit 1`). A stale tag in the way is deleted, never skipped around.

## Publishing

- An alpha: push the tag on the pull request head (`gh release create` rejects a branch commit as
  `--target`), then `gh release create <tag> -R {config.repo} --prerelease --latest=false
  --verify-tag`, so the stable release stays Latest. Check the uploaded asset carries the change and
  its version is the alpha's.
- A stable release: the release workflow attaches the asset (and the manifest version, for an
  integration). **Done** means the release shows the new version with its asset attached, is marked
  Latest, and the default branch's CI, including the HACS and hassfest validation that reads the
  release, is green.
- Never merge a pull request or delete its branch before its checks have finished: HACS validation
  reads the pushed branch and fails with "Not Found" when it is gone.
- On a pull request from a fork, `hacs/action` validates the fork's repository. A card whose built file
  is only in releases fails there whatever the change, because the fork has no releases ("Repository
  structure ... is not compliant"): skip that job when the head is in another repository
  (`if: github.event_name != 'pull_request' ||
  github.event.pull_request.head.repo.full_name == github.repository`). An integration has its code in
  the tree and passes: keep the check there, and read a failure as real.

## Updating and test builds: the FAQ

`{config.faq.update}`, `{config.faq.testBuild}` and `{config.faq.rollback}` hold the project's exact
steps and become `docs/FAQ.md`; replies link its anchors. The usual form for updating: Settings →
System → Updates (or the update entity) in Home Assistant 2026.11 and later, or the Marketplace's
page for the project; HACS → the project → Update on older Home Assistant; then restart Home
Assistant, or reload the browser for a card. A test build is installed with ⋮ → "Install another
version" (the list holds the last 30 GitHub releases); going back is the same with the stable
version.

## Never touch a user's Home Assistant

A user's Home Assistant, including the maintainer's, is for reproducing and verifying: read state,
render templates, install a released version to verify it, drive the UI as a user would. Never
create or change scripts, automations, helpers, integrations or dashboard configuration there to
work around a bug ([autonomy](../topics/autonomy.md)); ask before changing a dashboard's card
configuration.
