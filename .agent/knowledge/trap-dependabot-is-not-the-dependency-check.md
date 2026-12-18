# Trap: no Dependabot PR does not mean the pins are current

`.github/dependabot.yml` is valid and Dependabot's version and security updates are enabled, but a week without Dependabot PRs says nothing about whether the pins are current:

- Version updates run weekly. Between two runs, every release lands without a PR.
- Dependabot filters out releases younger than its cooldown, even though `dependabot.yml` sets no `cooldown`. Its job log says `Filtered out N versions due to cooldown`. On 2026-12-11 it skipped Astro 7.5.0 (one day old) and Electron 45.6.2 to 45.7.0 (up to three days old), reporting the older 7.4.14 and 45.6.1 as "latest" and the newer pins as needing no update.
- A job that finds nothing opens no PR and shows only "No PRs affected" on Insights → Dependency graph → Dependabot.

So the maintenance round checks the pins itself with `npm outdated` instead of assuming Dependabot covers them. Astro and Electron bumps still get their changelogs read and both fixture legs run (`AGENTS.md`). The job logs are the "Dependabot Updates" runs: `gh run list -R Igloczek/astro-electron --workflow "Dependabot Updates"`, then `gh run view <id> --log`.
