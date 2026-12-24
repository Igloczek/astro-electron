# Program: maintenance rounds

Run weekly by `Weekly maintenance` when `{config.maintenance}` is `weekly`, or as the last step of
the [daily sweep](sweep.md) when it is `daily`. It cuts no release of its own: a user-facing change
it merges ships like any other merge ([releases](../topics/releases.md)).

## 0. Set up

`git fetch --no-tags origin` and read from the default branch on origin: `.agent/oss.json`, the
project's `AGENTS.md`, and the topics below. Read the threads first so nothing runs twice
([chief-of-staff](../topics/chief-of-staff.md#rules-for-every-thread)).
Each round that changes code runs in its own worktree thread, briefed as
[chief-of-staff](../topics/chief-of-staff.md) says.

## 1. Rounds

1. **Refactor round.** The code merged since the last round and nearby debt: cleaned up without
   breaking anything, test-first, behaviour and API unchanged (no API change without a council).
2. **Stale memory.** Notes in `.agent/knowledge/` and `.agent/decisions/` that the code, a release or
   a later decision made wrong are corrected or deleted; a pending question that was decided becomes
   a decision. Then `iglo.memory prepare`, `iglo.memory gc`, and the vectors committed
   ([memory](../topics/memory.md)).
3. **Dependencies.** Safe bumps Dependabot does not cover are applied; postponed ones are named
   ([dependencies](../topics/dependencies.md)).
4. **Security audit** ([security](../topics/security.md)): alerts, the ecosystem audit, upstream
   advisories against the floors, and a substantive rotating deep check from the Deep Security
   Review & Hardening checklist (rotate sections 1-5; always apply section 6; name the section,
   evidence, findings and residual risk in the report), plus the review of credentials, network
   and logging paths.
5. **Upstream review**: what changed upstream since the last round that the daily watch only skimmed,
   and the checks run against each upstream's newest stable release (unless its harness is stalled)
   ([dependencies](../topics/dependencies.md)).
6. Anything the project's `AGENTS.md` adds to the round.

Each code change goes through a pull request with `{config.verify}` green on its head; a change
that touches no code (stale memory, docs) goes straight to the default branch with `[skip ci]`
([engineering](../topics/engineering.md#changes)). The refactor round also checks that every
`push` and `pull_request` workflow ignores the non-code paths.

## 2. Report and settle

One message to `Chief of staff`: what each round changed (pull requests), what was postponed and
why, and the security and upstream results. Nothing changed, postponed or found: only the
security check's section, evidence and residual risk. Settle the thread.
