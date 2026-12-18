# Dependencies and the upstream watch

## Dependency updates

- **Dependabot** opens the weekly version updates and the security updates the project's
  `dependabot.yml` configures. The issue workflow and its `Build #N` thread handle each ([external-prs](external-prs.md)).
- **The maintenance round** ([maintenance](../programs/maintenance.md)) applies the safe bumps
  Dependabot does not cover (for example pins in a manifest, a test harness that follows upstream).
  A major bump that breaks something is postponed and named in its report; one with breaking
  signatures in a runtime dependency is a quality risk for the maintainer (bucket 3).
- **Upstream frameworks and runtimes the project supports across a range** (the ones in
  `{config.upstream}`) get an upstream review, not a blind merge, when bumped across a minor or
  major: read the changelog, then run the full checks on both the oldest supported and the newest
  release. The project's `AGENTS.md` or `CONTRIBUTING.md` says how to run against a given version.
- Keep the declared floors honest: code may only use APIs the oldest supported release has; raising
  a floor is a deliberate change (a security floor is in [security](security.md); any other
  narrowing of a supported range is bucket 3).
- A change that starts using an upstream API checks it on the newest stable release as well as the
  floor. An internal API (not in the upstream's public API) is avoided, or guarded (a fallback when it is
  missing, with a test that covers it) and named in the change: release notes do not announce their
  removal.

## The upstream watch (daily)

For each upstream in `{config.upstream}`, look at releases from the last 24 hours (`npm view <pkg>
time --json` for npm packages, `gh release list -R <owner>/<repo>` for GitHub releases; nightlies
where the entry says so).

- Read the changelog for anything that could affect the project: the APIs it uses, the formats it
  reads or writes, the contract it mirrors. The entry's `watch` note and the project's
  `{config.docs.upstream}` say what to look for.
- When something could affect us, run `{config.verify}` and, where it matters, the project's check
  against that release locally in a scratch worktree.
- Launch a build thread for a needed fix or a [justified feature](autonomy.md#is-a-feature-needed)
  that an upstream change makes possible.
- **The harness keeps up.** For a new stable release, check that the test harness or plugin the
  checks run on has a release supporting it (a registry or `gh release list` lookup). None (frozen,
  archived, superseded) is a stalled harness: report it to `Chief of staff` and launch a build to
  move to its successor. Until then the README's supported range says the newest release is
  untested; with no successor, narrowing the claimed support is bucket 3. The maintenance round
  installs and runs the checks against the newest stable: a failure there that the changelog does
  not explain is an unannounced break: report it to `Chief of staff` and launch a build.
- Nightlies are read and tested, not released against, unless they announce a break we can prepare
  for.
- A gate the project waits on (for example an upstream release that unlocks a 1.0.0) is reported to
  `Chief of staff` the day it ships.

## Forks of an unmaintained upstream

When the project is a fork (its `AGENTS.md` says so), upstream is read-only: never push, open or edit
issues or pull requests, comment, react or run workflows there; every one of those notifies its
maintainer. Fetch with `--no-tags`, never bring upstream tags back, and refer to upstream versions by
commit. Reporters of upstream issues hear about fork fixes only through the project's own tracking
issue, as its `AGENTS.md` says.
