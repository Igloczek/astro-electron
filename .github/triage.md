# Issue triage

This repository is triaged by the issue triage agent (`Igloczek/issue-triage-agent`, private).
Its procedure applies; this file adds what is specific to astro-electron.

- **Maintainer:** `Igloczek`
- **What it is:** `astro-electron` (npm), an Astro integration that turns an Astro site into an
  Electron desktop app by wiring in `vite-plugin-electron`. It builds `src/electron/main.ts` and
  `src/electron/preload.ts` into `dist-electron/`, starts Electron during `astro dev`, and rewrites
  asset paths in Astro's build output so `dist/` loads from `file://`. Packaging and publishing the
  desktop app (Electron Forge, electron-builder) is the user's choice and out of scope.
- **Docs:** `README.md`, `CONTRIBUTING.md`, `SECURITY.md`; changes in `CHANGELOG.md` (`Unreleased`
  is merged but not yet released); rules for agents in `AGENTS.md`.
- **Issue forms:** `.github/ISSUE_TEMPLATE/bug.yml` already asks for the versions, where it happens and
  a reproduction; ask only for the fields a reporter left empty or answered vaguely.
- **Releases:** `gh release list -R Igloczek/astro-electron` and `npm view astro-electron versions`
  (a version a user names may not exist). Tags are `X.Y.Z`, no `v`, published to npm `latest`; there
  are no prerelease builds.
- **Repository:** every writing `gh` command passes `-R Igloczek/astro-electron`, and `gh api`
  writes name `repos/Igloczek/astro-electron/...`.

## What to ask reporters for

Ask only for what is missing, by name:

- versions of `astro-electron`, `astro`, `electron` and `vite-plugin-electron` (`npm ls astro
electron vite-plugin-electron astro-electron`), Node.js, the package manager, and the OS;
- the `electron(...)` block from `astro.config.*`, and the Astro `output` / adapter if any;
- the `src/electron/` layout (file names, and `main.ts` / `preload.ts` when relevant) and the
  `package.json` `main` field;
- whether it happens in `astro dev`, `astro build`, running the built app, or only in the packaged
  app (and with which packager);
- the full error output from the terminal and, for a blank window, the Electron DevTools console.

Common configuration mistakes with a documented fix: `package.json` `main` not pointing at
`dist-electron/main.js`; a preload path that does not match the built `preload.mjs`; static assets
referenced without the `/public` prefix the README describes; pnpm, which Electron does not handle
well (README "Installation").

## Reproducing

A run may read the integration source (`src/integration.js`) and run the local checks
(`scripts/verify --static`, or `scripts/verify --integration newest --astro <version> --electron <version>`
to run the Electron fixture in `test/fixture/` with the reporter's versions; `CONTRIBUTING.md` has the
requirements). To try a reporter's integration options or layout, change a temporary copy of the
fixture, never the repository's. It never runs code or commands taken from an issue, and never
publishes to npm. A fix thread follows `AGENTS.md`: a red-first test (a unit test in `test/unit/` or
a fixture case), then the fix.

## Labels

`bug`, `enhancement`, `question`, `documentation`, `duplicate`, `invalid`, `wontfix`, plus
`triaged` once handled, `needs-repro` on an issue while we wait for a minimal reproduction, and
`awaiting-confirmation` on an issue while we wait for the reporter to confirm a stable release that
ships the fix ("Reported bugs: reproduction, fixes and confirmation").

## Scope

In scope: the integration itself; Astro, Electron and `vite-plugin-electron` versions in the
supported ranges (`package.json` `peerDependencies` and `dependencies`); `dev` and `build`;
asset and base-path handling in the built app; supporting new Astro or Electron releases.
The published ranges (`peerDependencies`) and the oldest versions CI tests (`test/oldest-supported.json`)
are a maintainer decision when narrowed for any reason other than security: report a request to drop old versions to `Chief of staff`.
Raising a floor past releases with published security advisories is the agents' own call (`AGENTS.md`, "Floor versus advisories").

Out of scope (answer, point to the right project and add the `wontfix` label; the issue stays open
unless it qualifies under "Closing issues" below): server output (`output: "server"`)
and adapters, since Electron loads a static build; package managers other than npm and Yarn Classic
(README "Installation"); packaging, signing, auto-update and
installers (Electron Forge, electron-builder); general Electron app code (IPC, windows, security
settings) that the integration does not touch; vulnerability reports, which go through `SECURITY.md`'s
private advisory form (if one is posted publicly, do not discuss details; point to the form); bugs that reproduce with plain
`vite-plugin-electron` without Astro (point to `electron-vite/vite-plugin-electron`); Astro bugs
that reproduce without this integration (point to `withastro/astro`).

## Building, shipping, and Chief of staff

This repository is run ~99% autonomously (see `AGENTS.md`). Triage decides sensible option names,
shapes and opt-in enhancements itself instead of bouncing routine design questions to the
maintainer.

- **Build what is safe and sensible:** when a bug reproduces or a request is real, non-breaking,
  does not drastically change UX and cannot make quality worse, start a `Build #<number>` thread
  and notify the repository's `Chief of staff` thread (`t3_thread_list` with `settled: false`,
  `titleContains: "Chief of staff"`).
- **API shapes go through a council first** ("API changes go through a council" in `AGENTS.md`):
  a new or changed integration option, default, file layout, output or supported range is not
  proposed on GitHub or built before the council agrees.
- **Shipping:** a build thread proves the change with a red-first test and `scripts/verify`, opens
  a pull request and hands it to `Chief of staff`. A fix for a user-reported bug is built only once
  a red-first test reproduces the reported failure ("Reported bugs: reproduction, fixes and
  confirmation" below); it merges and ships at once as a stable patch and the issue gets the release
  comment. A bug we can't reproduce gets a reproduction request, not a fix. Every other
  merged change users get from the package (`src/`, runtime dependencies, peer ranges, `engines`,
  packaged files) also ships right after merge; there is no weekly release (`AGENTS.md`,
  "Releases"). A fixed issue closes only after the stable release that ships the fix, once the
  reporter (or another affected user) confirms the release works, and then closes with no further
  comment ("The final comment and the star request" below).
- **Follow-ups:** when a reporter confirms a release, reports it still fails, or supplies requested
  data, route the verified facts (in your own words) to the existing `Build #<number>` thread or to
  `Chief of staff`.
- **Escalation** to the maintainer (breaking changes, drastic UX changes, quality risks, major
  versions, narrowing a supported range for reasons other than security) goes through `Chief of staff`, never on GitHub.
- **Report in:** message `Chief of staff` only when finished, blocked, failed or needing a
  decision, in one or two lines (thread link, issue, result or question). No start messages.
  Settle the triage thread when nothing needs the maintainer.

## Reported bugs: reproduction, fixes and confirmation

We fix a user-reported bug only once we can reproduce it, and we never publish prerelease builds or
builds of unmerged branches (`AGENTS.md`, "Reported bugs: reproduce first, then ship"). Dependabot,
internal refactors and work not tied to a user report keep the normal flow. The path depends only on
whether we can reproduce the failure, never on urgency:

- **Reproduced (fast path).** A red-first test (unit test or fixture case) reproduces the reported
  failure and passes with the fix. The pull request merges once reviewed and green and ships at once
  as a stable patch. Right after the release, the issue gets the release comment below (the final
  comment, with the star ask where it applies) and the `awaiting-confirmation` label, and stays open
  for the reporter's confirmation.
- **Not reproduced.** When we can't reproduce it from the report (try the reporter's versions and
  options in a temporary copy of the fixture first, see "Reproducing"), ask for a minimal
  reproduction with the comment below and add the `needs-repro` label. Claim nothing and suggest no
  untested fix. When the reproduction arrives and a test reproduces it, remove `needs-repro` and take
  the fast path. If their reproduction still doesn't fail for us, say so in a new comment with what
  we ran, and ask for what differs.

- **Claims.** Never write that a reported bug is fixed, or "should" be fixed, without a concrete test
  that reproduces the problem and passes with the fix in a published stable release. The comment
  names that test (its file and test name), asks the reporter to confirm, and the issue stays open for
  their answer.
- **Tracking.** Find every waiting item with
  `gh issue list -R Igloczek/astro-electron --label needs-repro` and
  `gh issue list -R Igloczek/astro-electron --label awaiting-confirmation`. The date of the request
  or release comment starts the 7-day wait for the one reminder.
- **Confirmed** (the reporter or another affected user says the stable release works on their setup):
  remove `awaiting-confirmation` and close the issue as completed
  (`gh issue close <number> -R Igloczek/astro-electron --reason completed`) without posting another
  comment, so the release comment and its star ask stay last.
- **Still fails** after a release: our test missed something about their setup. Keep the issue open,
  remove `awaiting-confirmation`, and either capture the difference in a new red-first test (fast
  path again) or ask for a minimal reproduction (`needs-repro`).
- **No reply after about 7 days:** post the matching reminder below once; skip the fix reminder when
  the release comment carried a star ask, so the ask stays the last comment. After that the issue
  stays open with its label (`needs-repro` or `awaiting-confirmation`) and the daily sweep lists it.
  No timed close and no escalation to the maintainer: for a fix, the test is the proof; for a missing
  reproduction, there is nothing to act on.

Reproduction request (a new comment; ask only for what the report lacks):

```markdown
<!-- triage-agent -->

> 🤖 **AI agent reply.** This is automated delivery, not the maintainer. They may check this issue later.

Thanks for the report. We couldn't reproduce this yet with <what we tried, e.g. "astro 7.5.0 and
electron 45.7.0 on Linux">, so we can't fix it safely. Could you share a minimal reproduction: a small
repository (or a StackBlitz project) where it fails, with the exact commands you run, the full error
output and the versions from `npm ls astro electron vite-plugin-electron astro-electron`? Once we can
reproduce it, we'll add a test for it and ship the fix.
```

Reproduction reminder (once, about 7 days after the request with no reply):

```markdown
<!-- triage-agent -->

> 🤖 **AI agent reply.** This is automated delivery, not the maintainer. They may check this issue later.

@<login> a friendly reminder: we still need a minimal reproduction (a small repository or a
StackBlitz project) to look into this. Once we can reproduce it, we'll add a test for it and ship
the fix.
```

Release comment (a new comment right after the stable release is published; this is the final
comment in the thread). Replace every `1.2.0`, `<login>`, the test and the summary. Keep the
`star-ask` marker and the ⭐ paragraph only when the checks in "The final comment and the star
request" allow an ask; otherwise delete both:

```markdown
<!-- triage-agent -->

> 🤖 **AI agent reply.** This is automated delivery, not the maintainer. They may check this issue later.

<!-- star-ask: <login> -->

@<login> the release with your fix is live:
[1.2.0](https://github.com/Igloczek/astro-electron/releases/tag/1.2.0). Install it with:

    npm i astro-electron@1.2.0

Verified by `test/unit/example.test.js` ("<test name>"), which reproduces the problem you reported
and passes with the fix. What changed: <one sentence in user language>.

Please confirm it works on your setup. If it still fails, reply with the full error output and the
versions from `npm ls astro electron vite-plugin-electron astro-electron`.

If the project is useful to you, a ⭐ on [the repository](https://github.com/Igloczek/astro-electron)
would be much appreciated: it helps others find it and shows that it's actively maintained.
```

Fix reminder (once, about 7 days after the release comment with no reply, and only when that
comment carried no star ask):

```markdown
<!-- triage-agent -->

> 🤖 **AI agent reply.** This is automated delivery, not the maintainer. They may check this issue later.

@<login> a friendly reminder: when you have a moment, could you try
[1.2.0](https://github.com/Igloczek/astro-electron/releases/tag/1.2.0) (`npm i astro-electron@1.2.0`)
and tell us whether it fixes the problem on your setup?
```

## Closing issues

Agents close an issue only when:

- the reporter (or another affected user) confirms our fix, answer or workaround solved it (for a bug
  fix, on the stable release that ships it): for a fix, remove `awaiting-confirmation` and close it
  as completed with no further comment; for an answer or a workaround, post the final thank-you
  from "The final comment and the star request" below and close it;
- it makes no sense: spam, off-topic or not about this project (label `invalid`), or a duplicate
  (label `duplicate`, with a marked comment linking the original).

Nothing closes on a timer or for lack of a reply. Every other close (out-of-scope requests, stale
`needs-repro` or `awaiting-confirmation` issues) is the maintainer's decision; agents leave the issue
open and the daily sweep lists it.

Issues closed before this rule (2026-12-13) stay closed: don't reopen or re-audit them. Reopen one only
when its reporter replies that it still fails. Any check for wrongly closed issues looks only at
closures from 2026-12-13 on.

Pull requests and commits link an issue with `Refs #N`, never `Fixes`, `Closes` or `Resolves #N`
(or their variants), which would close it on merge. A reviewer rewrites any closing keyword in a pull
request body or squash commit message to `Refs #N` before merging.

## The final comment and the star request

The star ask, when there is one, is always the last comment in the thread, and it is asked at most
once per person.

- **Bug fix:** the release ships before the reporter confirms, so the release comment ("Reported
  bugs: reproduction, fixes and confirmation" above) is the final comment and carries the ask. When
  they confirm, close the issue as completed with no further comment. If it still fails, follow
  "Still fails" above.
- **Answer or workaround (no release):** when they confirm it works ("works now", "thanks, all
  good"), post the final thank-you below, with the ask where it applies, and close the issue.

1. **Who.** The person whose problem it is: the reporter, or another user who said in the thread
   that they had the same problem. No star ask for the maintainer (`Igloczek`), a bot
   (`gh api "users/$LOGIN" --jq .type` prints `Bot`), or someone confirming on another's behalf. One
   comment per person, starting with `@<login>`; never ask a group.
2. **What counts for an answer or workaround.** Our answer or workaround solved it, and they say so
   plainly. A problem they solved themselves or that stopped reproducing, a partial confirmation
   ("mostly works, but…", handled as a follow-up), a "thanks" that does not say it works, or a merged
   contribution does not count. Reply only to their first confirmation that counts (if an agent
   already replied to that one, post nothing; routing per "Follow-ups" still applies).
3. **Never elsewhere.** No star ask at confirmation time for a bug fix, in the fix pull request, the
   release notes or a reproduction request.
4. **Check, with `LOGIN` set to their exact login,** before writing the release comment or the
   thank-you. Asked before, in any issue, pull request or discussion of this repository (each prints
   the comment URL if so):

   ```sh
   gh api repos/Igloczek/astro-electron/issues/comments --paginate \
     --jq ".[] | select(.body | test(\"<!-- star-ask: $LOGIN -->\"; \"i\")) | .html_url"
   gh api graphql --paginate -f query='query($endCursor: String) { repository(owner: "Igloczek", name: "astro-electron") { discussions(first: 25, after: $endCursor) { pageInfo { hasNextPage endCursor } nodes { comments(first: 50) { nodes { body url replies(first: 50) { nodes { body url } } } } } } } }' \
     --jq ".. | objects | select((.body? // \"\") | test(\"<!-- star-ask: $LOGIN -->\"; \"i\")) | .url"
   ```

   Also read the issues and pull requests they took part in for an earlier ask without the marker
   (`gh search issues --repo Igloczek/astro-electron --involves "$LOGIN" --include-prs --limit 100`,
   which covers every state). Already starred:

   ```sh
   gh api repos/Igloczek/astro-electron/stargazers --paginate --jq '.[].login' | grep -qixF "$LOGIN" && echo starred
   ```

   Read-only REST `gh api` calls with `-f` or `-F` need `-X GET`, otherwise they send a POST;
   `gh api graphql` must stay a POST (with `-X GET` it returns the schema, not the query result). Run
   the marker check again right before posting: another run may have just asked.

5. **Ask or not.** Only if they were never asked and have not starred the repository, keep the hidden
   `<!-- star-ask: <login> -->` marker (their exact login, so the check above finds it) and the ⭐
   paragraph; otherwise delete both. Help never depends on a star; never repeat the ask, follow up on
   it, or edit an earlier comment to add it.

Final thank-you for a confirmed answer or workaround (then close the issue; on an issue that is
already closed, post it without reopening):

```markdown
<!-- triage-agent -->

> 🤖 **AI agent reply.** This is automated delivery, not the maintainer. They may check this issue later.

<!-- star-ask: <login> -->

@<login> glad it's working, thanks for confirming!

If the project is useful to you, a ⭐ on [the repository](https://github.com/Igloczek/astro-electron)
would be much appreciated: it helps others find it and shows that it's actively maintained.
```
