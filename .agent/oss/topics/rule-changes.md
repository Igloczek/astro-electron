# Changing a rule

The rules in `.agent/oss/` are the same text in every project. They change in one place,
[`Igloczek/oss-autopilot`](https://github.com/Igloczek/oss-autopilot), and reach every project
through its sync, never through local edits.

## When the maintainer gives a new rule

A `Chief of staff` that receives a new rule, correction or way of working sorts it:

- **It would apply to every project** (comms, triage, releases, alphas, closing, pruning, security,
  how threads work): it goes upstream. Launch a worktree thread in the `oss-autopilot` project that
  opens a pull request there with the change in the playbook's own words (the maintainer's words
  quoted in the pull request body), and send the pull request link and the maintainer's words to the
  `Chief of staff` thread of the `oss-autopilot` project. That thread reviews, merges and syncs it
  into every project. Do not rewrite the rule into this project in the meantime.
- **It is specific to this project** (its scope, API, build, a channel detail only it has): it goes
  into the project's `AGENTS.md`, `.agent/oss.json` or linked docs, through the project's normal
  flow.
- **Unsure**: treat it as upstream; the upstream review can still send it back.

## Never edit `.agent/oss/` in a project

- It is a vendored copy, checked by hash. Any local edit is drift: the daily sweep reports it, and
  the next sync overwrites it.
- To improve the playbook from a project, open the upstream pull request as above. A project may
  propose a change; it never forks the text.
- The project's config is the place for project facts the playbook needs. A new config field is an
  upstream change (the schema lives in the playbook).

## Drift

The daily sweep runs `python3 .agent/oss/bin/oss_check.py --upstream`. It reports a local edit
(the copy no longer matches its own hash), a copy behind upstream (another version is on
`oss-autopilot`'s default branch), and config or `AGENTS.md` problems. The sweep reports drift to
`Chief of staff`, which forwards it to the `oss-autopilot` `Chief of staff`; it never fixes the copy
by hand.
