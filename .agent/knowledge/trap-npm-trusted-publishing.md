# Trap: npm trusted publishing (OIDC) setup

Releases publish from `.github/workflows/publish.yml` with npm trusted publishing (OIDC), not an npm token. Getting it to work took three fixes in September 2026 (PRs #8, #9, #10), all still needed:

- It needs a recent npm (trusted publishing needs npm 11.5.1 or newer), so the workflow runs on Node.js 26 with `check-latest` instead of the npm bundled with an older Node.js.
- `actions/setup-node` with `registry-url` writes an `.npmrc` with an empty `NODE_AUTH_TOKEN`; an empty token makes npm try token auth and fail instead of using OIDC. The workflow deletes the `_authToken` line before publishing ("Remove empty npm token").
- The workflow only runs for tags in the form `X.Y.Z` (no `v`) and checks the tag matches `package.json`'s `version`.

The npm package's trusted-publisher setting must name this repository and `publish.yml`; renaming the workflow file breaks publishing.
