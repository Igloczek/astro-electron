# Releasing

`astro-electron` ships to npm `latest` only, from an `X.Y.Z` tag (no `v` prefix, no prerelease
suffix) on `master`. `.github/workflows/publish.yml` publishes with npm trusted publishing and
rejects any tag that is not exactly `X.Y.Z`, does not match `package.json`'s `version` or is not on
`master`.

## Steps

1. One commit that turns `CHANGELOG.md`'s `Unreleased` section into `## X.Y.Z - YYYY-MM-DD` and
   sets the `package.json` `version`.
2. `scripts/verify` and `scripts/guard origin/master` on that commit (`scripts/guard <previous tag>`
   when the changes are already on `master`), then push it to `master`.
3. Check the tag is free (`git ls-remote --tags origin X.Y.Z`), tag `X.Y.Z` and push the tag by name:
   `git push origin X.Y.Z`, never `--tags`.
4. `gh release create X.Y.Z -R Igloczek/astro-electron` with the notes below.
5. The tag runs `publish.yml`.
6. Done means `npm view astro-electron version` shows `X.Y.Z` and `master` CI is green.

## Release notes

Short, in user language, in the style of 0.6.1, 0.6.2 and 1.0.0:

- an optional one-line lead ending in a colon;
- plain `- ` bullets, each saying what changed for the user (upgrade advice for a breaking release
  is a bullet too);
- then `See [CHANGELOG.md](https://github.com/Igloczek/astro-electron/blob/X.Y.Z/CHANGELOG.md).`,
  linking the tag, without an anchor.

No bold and no headings. A single small change gets one plain sentence, as in 0.6.1.

## Versions

Patch by default; minor for a feature or a raised floor; major only with the maintainer.
