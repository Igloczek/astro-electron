# Channel: `npm`

An npm package, published to npm `latest` from a stable tag on the default branch by the project's
publish workflow with npm **trusted publishing**. Updating costs users nothing beyond an install, so
changes ship as soon as they merge.

**Alphas: no.** There are no alpha, beta, release-candidate or other pre-release versions, no
dist-tags other than `latest`, no GitHub pre-releases and no builds of unmerged branches for users.
A reported bug is fixed only once a red-first test reproduces it; otherwise we ask for a minimal
reproduction ([reported-fixes](../topics/reported-fixes.md)).

## Versions

- **Patch** by default; **minor** when the release adds a feature or raises a supported floor (for
  security or any other reason); **major** only with the maintainer (bucket 3).
- The publish workflow accepts only a plain stable tag matching `package.json` on a commit in the
  default branch; the project's tag form is `{config.tagPrefix}X.Y.Z`.
- **Done** means `npm view {config.package} version` shows `X.Y.Z`, the GitHub release exists with
  user-language notes, and the default branch's CI is green.

## Pre-release check

Every release, and the daily sweep, checks that nothing but stable versions is out:

```sh
npm view {config.package} versions dist-tags --json        # any version with a "-", any dist-tag but latest
gh release list -R {config.repo} --limit 1000 --json tagName,isPrerelease --jq '.[] | select(.isPrerelease) | .tagName'
git ls-remote --tags origin                                  # any tag with a pre-release suffix
```

- **GitHub**: agents delete a pre-release with its tag, and a bare pre-release tag, themselves
  ([pruning](../topics/pruning.md)).
- **npm**: agents cannot. Trusted publishing gives the publish workflow a token for `npm publish`
  only, and agents have no npm login. `Chief of staff` sends the exact commands as a blocker
  ([escalation](../topics/escalation.md)): `npm unpublish {config.package}@<version>` where npm's
  policy allows it (within 72 hours of publishing, or later if no other package depends on it, it had
  under 300 downloads last week and it has a single owner); otherwise
  `npm deprecate {config.package}@<version> "Pre-release build, not supported. Use the latest stable version."`
  and `npm dist-tag rm {config.package} <tag>`. A stray dist-tag on a stable version needs only
  `npm dist-tag rm`.
- Stable versions are never deleted, unpublished or deprecated.

## Updating, for the "Fixed in" and final comments

The exact commands for that version, and the npm page:

- `npm i {config.package}@X.Y.Z` (and the project's other package managers, for example
  `bun add {config.package}@X.Y.Z`), as `{config.faq.update}` lists them in `docs/FAQ.md`, which
  replies link;
- `https://www.npmjs.com/package/{config.package}/v/X.Y.Z`.

## Reproduction requests

Ask for a minimal reproduction: a small repository or a StackBlitz project, with the exact commands
and the versions of the package, the framework and the runtime. Label `needs-repro`. The template is
in [comments](../templates/comments.md).
