# 2026-12-12: Security-only floor raises are decided by agents and ship as a minor release

Decision (maintainer, 2026-12-12): raising a peer floor (or `engines.node`) only to exclude releases with published security advisories is the agents' own call. It is never escalated to the maintainer. It ships at once as a minor release. The maintainer is not told either: the playbook does not count it as a blocker ([escalation](../oss/topics/escalation.md)), which replaces the one-line notice this decision first asked for.

Why: the maintainer does not want to be asked about routine security floor raises (the 1.1.0 raise, `2026-12-12-raise-floors-astro-7.4.14-electron-43.8.4.md`, was the last one escalated). Users who cannot upgrade pin the previous minor line, which the README names.

Still the maintainer's decision (bucket 3): narrowing a supported range for any other reason, such as dropping old versions for convenience or because of an API break, and any major release.

How it is applied: the shared playbook's [security](../oss/topics/security.md) ("Floor versus advisories") and [npm channel](../oss/channels/npm.md) (minor for a raised floor). The floor rises to the lowest release with no known advisory; affected ranges above the floor are documented in the README and `.agent/knowledge/supported-version-ranges.md`, not encoded in the range.
