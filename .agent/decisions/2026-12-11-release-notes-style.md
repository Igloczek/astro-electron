# 2026-12-11: GitHub release notes follow the maintainer's plain style

Decision (maintainer, 2026-12-11): GitHub release notes keep the style the maintainer used for 0.3.0 to 0.6.1. The first 1.0.0 notes used bold paragraph headings and a "Full notes:" link to `master`; the maintainer said they did not match earlier releases, and the body was rewritten.

The style (examples: 0.6.1, 0.6.2, 1.0.0):

- An optional one-line lead ending in a colon.
- Plain `- ` bullets, each saying what changed for the user. Upgrade advice for a breaking release is one of the bullets, not a separate section.
- A closing line `See [CHANGELOG.md](https://github.com/Igloczek/astro-electron/blob/X.Y.Z/CHANGELOG.md).` that links the tag, not `master`, and has no anchor.
- No bold and no headings.
- A single small change gets one plain sentence, as in 0.6.1.

Why: the notes are read by users on GitHub and in release notifications; short plain notes match the rest of the project's history, and a link to the tag keeps showing that release's changelog after `master` moves on.

The style lives in `RELEASING.md` ("Release notes"); the shared playbook's [releases](../oss/topics/releases.md) defers to the project's release doc for it.
