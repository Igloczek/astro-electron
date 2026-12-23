# Trap: `paths-ignore` on pull requests only works without required checks

`ci.yml` and `codeql.yml` skip changes that touch no code through `paths-ignore`, on `push` and on `pull_request`. The `pull_request` part is safe only because `master` has no branch protection and no rulesets (checked 2026-12-23), so no check is required to merge. With a required check, a pull request that touches only ignored paths would wait for it forever.

Rule: before making any check required on `master`, remove `paths-ignore` from `pull_request` in the workflow that runs it. Tag pushes ignore path filters, so `publish.yml` has none.
