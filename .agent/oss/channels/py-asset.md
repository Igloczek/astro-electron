# Channel: `py-asset`

A single downloadable script attached to each GitHub release (for example a plugin a desktop app
installs from one `.py` file). Users download the asset and install it in the host application.

**Alphas: yes.** A fix that depends on the user's own printer, device, application or server setup
is tried on that setup first ([reported-fixes](../topics/reported-fixes.md)).

## The asset

- The asset is always named `{config.package}`. Host applications usually key a plugin by its file
  name, so an alpha installs over a release, and the stable release over an alpha, like any update,
  while a renamed file would install as a second plugin. Tell users to keep the exact name (rename
  `name (1).py` back).
- Link the asset of the exact version: `https://github.com/{config.repo}/releases/download/<tag>/{config.package}`.
  Never `releases/latest/download/...` for an alpha: it serves the stable release. The latest link is
  only for "go back to the latest release".

## Versions

- Stable releases are normal releases and marked Latest, also on `0.x`: only alphas are
  pre-releases.
- **Minor** when the release adds a feature, **patch** otherwise; a major (and a `1.0.0`) needs the
  maintainer.
- An alpha's base `X.Y.Z` is the next patch or minor after the latest release, the version the fix
  would ship as; the latest release's tag must be in the alpha's history.

## Publishing

- The tag drives the release workflow, which builds the asset with the tag's version and attaches
  it; an alpha is published as a pre-release, never Latest. The project's alpha and release commands
  check the tag before it is pushed (`{config.alpha.command}`, `{config.release.command}`).
- **Done**: the release shows the new version with `{config.package}` attached and is marked Latest,
  and the default branch's CI is green. For an alpha: the pre-release exists with the asset attached
  and is not Latest.

## Updating and test builds: the FAQ

`{config.faq.update}` holds the project's exact steps (download the asset from the exact release,
install it in the host application's plugin window replacing the installed one, keep the file name,
what stays: settings, data); `{config.faq.testBuild}` and `{config.faq.rollback}` the same for a
test build and for going back. They become `docs/FAQ.md`; replies link its anchors.
