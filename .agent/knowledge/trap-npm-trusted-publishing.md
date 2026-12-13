# Trap: npm trusted publishing (OIDC) setup

Releases publish from `.github/workflows/publish.yml` with npm trusted publishing (OIDC), not an npm token. Getting it to work took three fixes in September 2026 (PRs #8, #9, #10), all still needed:

- It needs a recent npm (trusted publishing needs npm 11.5.1 or newer), so the workflow runs on Node.js 26 with `check-latest` instead of the npm bundled with an older Node.js.
- `actions/setup-node` with `registry-url` writes an `.npmrc` with an empty `NODE_AUTH_TOKEN`; an empty token makes npm try token auth and fail instead of using OIDC. The workflow deletes the `_authToken` line before publishing ("Remove empty npm token").
- The workflow only runs for tags in the form `X.Y.Z`, `X.Y.Z-beta.N` or `X.Y.Z-alpha.<issue>.<build>` (no `v`), checks the tag matches `package.json`'s `version` (`scripts/release-channel.mjs`), and publishes with the matching `--tag` (`latest`, `beta`, `alpha`). npm refuses to publish a prerelease version without `--tag`.

The npm package's trusted-publisher setting must name this repository and `publish.yml`; renaming the workflow file breaks publishing. The setting binds the repository and the workflow file (and an environment, if one is set; none is), not a branch, so an alpha tag on an unmerged branch commit publishes the same way. The first alpha publish is the live check of that; until one has run, it is unproven here.
