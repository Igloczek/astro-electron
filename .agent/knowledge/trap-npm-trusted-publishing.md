# Trap: npm trusted publishing (OIDC) setup

Releases publish from `.github/workflows/publish.yml` with npm trusted publishing (OIDC), not an npm token. Getting it to work took three fixes in September 2026 (PRs #8, #9, #10), all still needed:

- It needs a recent npm (trusted publishing needs npm 11.5.1 or newer), so the workflow runs on Node.js 26 with `check-latest` instead of the npm bundled with an older Node.js.
- `actions/setup-node` with `registry-url` writes an `.npmrc` with an empty `NODE_AUTH_TOKEN`; an empty token makes npm try token auth and fail instead of using OIDC. The workflow deletes the `_authToken` line before publishing ("Remove empty npm token").
- The workflow only runs for tags in the form `X.Y.Z` (no `v`, no prerelease suffix), checks the tag matches `package.json`'s `version` and is on `master`, and publishes with plain `npm publish` (dist-tag `latest`). npm refuses to publish a prerelease version without `--tag`, which is one more guard: this package publishes no prereleases.

The npm package's trusted-publisher setting must name this repository and `publish.yml`; renaming the workflow file breaks publishing. The setting binds the repository and the workflow file (and an environment, if one is set; none is), not a branch; the "on `master`" check in the workflow is what keeps other commits from publishing.

Agents have only this trusted-publishing path, no npm token: they cannot run `npm unpublish`, `npm deprecate` or `npm dist-tag rm`. Any npm cleanup is done by the maintainer by hand ([decision](../decisions/2026-12-13-close-only-junk-npm-cleanup-is-manual.md)).
