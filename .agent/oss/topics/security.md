# Security alerts and advisories

## Every day (the sweep)

- Repository alerts: `gh api repos/{config.repo}/dependabot/alerts`, `.../code-scanning/alerts` and
  `.../secret-scanning/alerts` (open ones). Each open alert gets a build thread, or a dismissal with
  a recorded reason when it is a false positive.
- The ecosystem audit, when the project has one: `{config.audit}`.
- **Upstream advisories against our floors.** Our own alerts and audit only see our lockfile and can
  miss them. For each upstream listed in `{config.upstream}` with `advisories: true`, read its
  published advisories (`gh api "repos/<owner>/<repo>/security-advisories?state=published&sort=published"`)
  and compare every affected range with the floor the project declares, including advisories
  reachable only through an opt-in setting or app code.

## Floor versus advisories

A supported upstream release with a known advisory means the floor rises to the lowest release with
no known advisory. Agents do it without asking (bucket 2 in [autonomy](autonomy.md)): the council
reviews the exact new floor, a red-first test exercises the advisory where the project could be
exposed, the change updates the declared range, the oldest-version test leg, the README's supported
versions and `CHANGELOG.md` (with the advisory ids), records a decision note, and ships at once as a
minor release. `Chief of staff` then tells the maintainer in one line; it is not an escalation. A
floor cannot exclude an affected range above it: list those in the README with the advice to use the
latest patch of a line.

## The weekly round

The maintenance round ([maintenance](../programs/maintenance.md)) also reviews what the code does
with credentials, addresses and the network: only the intended hosts are contacted, secrets never
reach logs or diagnostics, and only the data the project needs is read back. The project's
`AGENTS.md` names its sensitive paths.

## Reports and leaks

- A vulnerability reported publicly: discuss no details on GitHub; point the reporter to the
  project's `SECURITY.md` or GitHub's private advisory form, and tell `Chief of staff`.
- A real credential a user posted: edit it out, tell them to revoke it ([triage](triage.md)).
- Never publish a vulnerability found in another project; report it privately to its maintainers.
- No scheduled GitHub CI for these checks: agents run them locally.
