# 2026-12-11: Dependabot opens separate PRs for astro, electron and vite-plugin-electron

Decision: Dependabot groups dev dependencies and GitHub Actions, but `astro`, `electron` and `vite-plugin-electron` each get their own pull requests.

Why: those three are what the integration actually depends on at runtime or in its contract. A new minor or major of any of them needs an upstream review (changelog, fixture on oldest and newest), and a grouped PR would hide which one broke the fixture. `vite-plugin-electron` 1.x is the example: its PR (#13) needs a maintainer decision while the other bumps do not.
