# OSS autopilot playbook

The shared rules for maintaining Igloczek's open-source side projects with no human in the loop:
issues and pull requests from strangers, triage, alphas, releases and reporter comms.

This directory is vendored, byte for byte, from
[`Igloczek/oss-autopilot`](https://github.com/Igloczek/oss-autopilot) into each project as
`.agent/oss/`. **Never edit it in a project.** A rule change goes upstream as a pull request there
([rule changes](topics/rule-changes.md)); `VERSION.json` names the version, commit and content hash
of this copy.

## Only with a reason

Do something only when there is a reason for it: no spam, no ceremony. That goes for issues, pull
requests, comments and messages alike. This is a pointer, not a ban: open an issue for your own
finding when it has a real use, not because a finding needs one.

## How to read it

- **The project's config** is `.agent/oss.json` ([schema](oss.schema.json)): the repository, its
  channel, package, commands and the paths of its own docs. Every `{config.x}` below means a value
  from it. Its optional `models` must match oss-autopilot's `consumers.json`; run
  `bun .agent/oss/bin/oss_issue.ts models` for the effective `primary`, `council` and `verify`
  selections (a local machine override replaces `.agent/oss.json` as a whole; defaults are Claude
  Opus 5.6 medium for `primary` and workflow councils, Opus 5.6 high for `delegate_task` councils,
  and `null` for `verify`, which is verification-only and never a worker).
- **The project's `AGENTS.md`** holds only what is specific to it: build, test and architecture
  pointers, scope, its public API. Where it and this playbook disagree on anything this playbook
  covers, this playbook wins; ask upstream for an exception instead of working around it.
- **Precedence inside the playbook:** the channel profile adds to the topics; the programs are
  checklists that apply the topics and never relax them.

## Topics

| Concern | File |
|---|---|
| The maintainer's standing rules (pinned; nothing loosens them) | [standing-rules](topics/standing-rules.md) |
| Who decides, the council, the three buckets | [autonomy](topics/autonomy.md) |
| The `Chief of staff` and the threads it runs | [chief-of-staff](topics/chief-of-staff.md) |
| Engineering: red-first tests, no red CI, `gh` hygiene | [engineering](topics/engineering.md) |
| Required CodeRabbit review and private triage before merge | [CodeRabbit](topics/coderabbit.md) |
| Project memory (`iglo.memory`) | [memory](topics/memory.md) |
| Issue triage | [triage](topics/triage.md) |
| Checking reports and evaluating alternatives | [investigation](topics/investigation.md) |
| Reporter comms: short replies, FAQ links, claims, reminders | [comms](topics/comms.md) |
| Definition of done: the issue ledger and the posting gate | [issue-ledger](topics/issue-ledger.md) |
| Ledger records that post nothing | [ledger-records](topics/ledger-records.md) |
| Fixing a user's report: direct fix, alpha or repro request | [reported-fixes](topics/reported-fixes.md) |
| Alphas from unmerged branches | [alphas](topics/alphas.md) |
| Releases and what counts as confirmed | [releases](topics/releases.md) |
| The final "release is live + star" comment | [final-comment](topics/final-comment.md) |
| External pull requests and Dependabot | [external-prs](topics/external-prs.md) |
| Batching waves of external pull requests | [pr-batches](topics/pr-batches.md) |
| Bots are participants: Dependabot, CodeRabbit, CI | [bots](topics/bots.md) |
| Security alerts, advisories and the deep review checklist | [security](topics/security.md) |
| Dependencies and the upstream watch | [dependencies](topics/dependencies.md) |
| Zero clutter: pruning temporary versions | [pruning](topics/pruning.md) |
| When an issue closes | [closing](topics/closing.md) |
| Escalation to the maintainer | [escalation](topics/escalation.md) |
| Changing a rule | [rule-changes](topics/rule-changes.md) |

Comment wording lives in [templates/comments.md](templates/comments.md). Each project's
`docs/FAQ.md` is generated from [templates/FAQ.md](templates/FAQ.md) and its config
(`bin/oss_faq.ts`); replies link its anchors instead of repeating routine steps.

## Channel profiles

The project's `channel` picks one:

- [`ha`](channels/ha.md): a Home Assistant integration or card installed from the Marketplace.
- [`npm`](channels/npm.md): an npm package. No alphas.
- [`py-asset`](channels/py-asset.md): a downloadable script attached to a GitHub release.

## Programs

What the workflows and scheduled tasks run. Each scheduled task's prompt only names its program.

- [issue](programs/issue.md): the `oss-issue` workflow's steps, one active run per issue or pull
  request (started immediately by the `oss-github` webhook workflow or a `nudge`).
- [sweep](programs/sweep.md): the daily `Chief of staff` sweep.
- [maintenance](programs/maintenance.md): refactor, memory, dependency, security and upstream rounds;
  weekly or inside the daily sweep, per `{config.maintenance}`.
- [retro](programs/retro.md): the weekly retro across all projects (runs in oss-autopilot).

## Scripts

Self-contained Bun + TypeScript (zero runtime dependencies), run from the project root.

- `bin/oss_issue.ts`: the per-issue ledger and the gate every agent comment, final comment and close
  goes through ([issue-ledger](topics/issue-ledger.md)); `nudge N --why ...` hands news to the
  issue's workflow run; `models` prints effective model selections; `batch` sieves waiting PRs.
- `bin/oss_faq.ts`: renders `docs/FAQ.md` (`--check` for drift).
- `bin/oss_check.ts`: checks this copy against its hash and upstream, the config against the
  schema, the FAQ and the size of `AGENTS.md`: `bun .agent/oss/bin/oss_check.ts --upstream`.
