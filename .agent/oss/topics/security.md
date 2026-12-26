# Security alerts, advisories and deep review

## Deep Security Review & Hardening checklist

Work through every relevant section and record concrete evidence (files/lines, tests, commands), not
"checked". Fix findings with regression tests in the same PR or round and state any residual risk.

### When this is required

- **Initial fork/adoption, before the first public release:** a full pass of sections 1-5
  (always apply section 6). Add
  `SECURITY.md` (private reporting route, supported versions, scope, no third-party probing) and
  the project's sensitive paths to `AGENTS.md`. The release stays held until findings are fixed.
- **Every pull request touching a sensitive surface:** auth, credentials/tokens/cookies, networking
  or host allowlists/redirects, parsing untrusted input (HTML, JSON, YAML, XML, CSV), storage,
  migration/import, services/actions, or CI/workflows/release scripts. Review the changed surface
  against the checklist, add or update the security regression tests, and tell the reviewer and
  verification gate what changed.
- **Weekly maintenance:** a substantive **rotating deep check** of one checklist section (rotate
  1→5 so all are covered regularly; section 6 always applies), naming the area, evidence, findings
  and residual risk in the maintenance report. This is separate from, and never replaced by, the alerts and audit below.

### 1. Threat model and sensitive paths

- Name the assets (for example passwords, tokens/cookies, account/contact data, device or asset
  IDs, API tokens, user content), trust boundaries and attacker-controlled inputs before reviewing
  code.
- **Network:** explicit host and HTTPS-scheme allowlists; validate URLs extracted from HTML
  (forms, links) and every redirect before sending a request; never downgrade or forward
  credentials/cookies across origins; reject userinfo, odd ports and lookalike hosts; bound
  redirects, timeouts and response sizes; prevent SSRF into private networks.
- **Redaction:** credentials, cookies, tokens, emails and identifying IDs must not reach logs
  (including `DEBUG`), diagnostics, exported attributes, exception messages/tracebacks, transport
  errors, caches or artifacts. Use typed, value-free error reasons; test sentinels at every sink.
- **SECURITY.md:** private reporting route, supported versions, scope, safe-harbour/no-probing
  rules kept accurate. A real credential posted publicly is removed and the reporter told to
  revoke it ([triage](triage.md)).

### 2. Untrusted-input parsing and injection/DoS resistance

- Treat responses, headers, HTML/JSON/YAML/XML/CSV and imported files as hostile: malformed,
  wrong types, truncated, deeply nested or oversized data must yield typed errors, never crashes,
  silent corruption or unbounded work.
- Cap sizes, counts, nesting, dates/ranges and loop iterations; set timeouts; parse HTML/XML with
  linear parsers and avoid backtracking regexes (ReDoS); reject non-finite numbers; never use
  `eval`/`exec` or unsafe deserialization.
- Check injection sinks: shell/command arguments, templates, HTML/XSS, path traversal, log
  injection. Validate all config/options/reauth/import inputs and service/action parameters
  (types, lengths, allowlists, date/window bounds) at the boundary.

### 3. Persistence, storage and privilege boundaries

- Store the least data needed; never put secrets/cookies/credentials in cache files, logs or
  exports. Prefer hashing identifiers used only for cache binding. Keep per-entry isolation.
- Reads must tolerate missing, corrupt, wrong-version or oversized store data and fail safe;
  writes must be atomic. Migration/import copies safely, never deletes or edits the old data, and
  is reversible; verify entity/device/statistics ownership moves only as intended.
- Check privilege boundaries: least-privilege services/actions, device/entry ownership checks,
  file paths and symlinks, and what diagnostics/artifacts export.

### 4. Supply chain and CI/workflow hardening

- Minimal `permissions`; pin GitHub Actions to full commit SHAs (Dependabot may update them) and
  container images to digests; set job timeouts. Never interpolate `${{ github.event.* }}` or
  other untrusted context into `run:` scripts: pass via env vars and validate; keep tokens scoped,
  `persist-credentials: false` where not needed, and artifacts zip-safe.
- Keep the dependency surface minimal (prefer built-ins; empty runtime requirements where
  possible), pins/lockfiles honest, and review Dependabot/code-scanning/secret-scanning alerts,
  the ecosystem audit, OSV/advisory databases and upstream advisories against the declared floors.

### 5. Security regression tests and static analysis

- Add focused automated tests for hostile form actions/redirects/HTTPS downgrades (prove no
  password POST to untrusted hosts), redaction sentinels in logs/diagnostics/attributes/caches,
  malformed/oversized/deep/ReDoS inputs, input and service bounds, and secret-free error paths.
- Enable security lint rules (Ruff `S`/Bandit or the ecosystem equivalent, plus existing
  correctness/asynchronous rules) in the project's verify entrypoint and CI; keep the security test
  file in the guard/real-path list; update tests whenever a sensitive path changes.

### 6. Strict testing-scope rule

**Defensive code, fixtures and local mocks/harness only.** Never probe, fuzz, scan, flood or send
malformed traffic to third-party servers or accounts, and never test with someone else's
credentials. Live checks are read-only against the maintainer's own instance, with consent and
secrets redacted from every report. Stop and ask when a test would cross this line.

## Everyday checks (the sweep)

- Repository alerts: `gh api repos/{config.repo}/dependabot/alerts`, `.../code-scanning/alerts` and
  `.../secret-scanning/alerts` (open ones). Each open alert gets a build thread, or a dismissal with
  a recorded reason when it is a false positive.
- Private reports: `gh api "repos/{config.repo}/security-advisories?state=triage"`. Handle them only
  there, never in a public issue, comment, branch or pull request that names the flaw.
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
minor release. It is not a blocker: the maintainer is not told ([escalation](escalation.md)). A
floor cannot exclude an affected range above it: list those in the README with the advice to use the
latest patch of a line.

## The weekly round

The maintenance round ([maintenance](../programs/maintenance.md)) runs the rotating deep check from
the checklist above and reviews what the code does with credentials, addresses and the network:
only the intended hosts are contacted, secrets never reach logs or diagnostics, and only the data
the project needs is read back. The project's `AGENTS.md` names its sensitive paths.

## Reports and leaks

- A vulnerability reported publicly: discuss no details on GitHub; point the reporter to the
  project's `SECURITY.md` or GitHub's private advisory form, and tell `Chief of staff`.
- A real credential a user posted: edit it out, tell them to revoke it ([triage](triage.md)).
- Never publish a vulnerability found in another project; report it privately to its maintainers.
