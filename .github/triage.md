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
  (a version a user names may not exist). Tags are `X.Y.Z` (npm `latest`), `X.Y.Z-beta.N` (npm
  `beta`) and `X.Y.Z-alpha.<issue>.<build>` (npm `alpha`), no `v`; see `npm view astro-electron dist-tags`.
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
`triaged` once handled, and `awaiting-confirmation` on an issue (and, for an alpha, its fix pull
request) while we wait for the reporter to confirm an alpha or a verified stable release ("Verified
fixes, alpha releases and confirmation").

## Scope

In scope: the integration itself; Astro, Electron and `vite-plugin-electron` versions in the
supported ranges (`package.json` `peerDependencies` and `dependencies`); `dev` and `build`;
asset and base-path handling in the built app; supporting new Astro or Electron releases.
The published ranges (`peerDependencies`) and the oldest versions CI tests (`test/oldest-supported.json`)
are a maintainer decision when narrowed for any reason other than security: report a request to drop old versions to `Chief of staff`.
Raising a floor past releases with published security advisories is the agents' own call (`AGENTS.md`, "Floor versus advisories").

Out of scope (answer, point to the right project, and close): server output (`output: "server"`)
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
  a pull request and hands it to `Chief of staff`. A fix for a user-reported issue or pull request
  takes one of two paths ("Verified fixes, alpha releases and confirmation" below): when a red-first
  test reproduces the reported failure (or we verified it on a setup we have), it merges and ships at
  once as a stable patch and the issue gets the "Fixed in X.Y.Z, verified by …" comment; when it
  depends on a setup we can't reproduce, it ships only as an alpha from the unmerged branch and
  merges after the reporter confirms it, then ships at once as a patch with a "Fixed in X.Y.Z"
  comment. Everything else ships in the Wednesday weekly release. Issues close only after the stable
  release that ships the fix. When the reporter (or another affected user) then confirms the release
  works, follow "Confirmed fixes and the star request" below.
- **Follow-ups:** when a reporter confirms a release, reports it still fails, or supplies requested
  data, route the verified facts (in your own words) to the existing `Build #<number>` thread or to
  `Chief of staff`.
- **Escalation** to the maintainer (breaking changes, drastic UX changes, quality risks, major
  versions, narrowing a supported range for reasons other than security) goes through `Chief of staff`, never on GitHub.
- **Report in:** message `Chief of staff` only when finished, blocked, failed or needing a
  decision, in one or two lines (thread link, issue, result or question). No start messages.
  Settle the triage thread when nothing needs the maintainer.

## Verified fixes, alpha releases and confirmation

No release (stable or beta) ships a fix for a specific user-reported issue or pull request until we
are sure it fixes the reported problem (`AGENTS.md`, "Fixes for reported issues wait for
confirmation"). Dependabot, internal refactors and work not tied to a user report keep the normal
flow. The path depends only on whether we can reproduce the failure, never on urgency:

- **Verified (fast path).** A red-first test (unit test or fixture case) reproduces the reported
  failure and passes with the fix, or we verified it on a setup we actually have. The pull request
  merges once reviewed and green and ships at once as a stable patch, with no alpha. The issue gets
  the "Fixed, verified" comment below and the `awaiting-confirmation` label, and stays open for the
  reporter's confirmation.
- **Unverified (alpha only).** The fix depends on an OS, Electron or Astro version, environment or
  setup we can't reproduce. Only an alpha is published from the unmerged branch; no merge, no stable
  and no beta until the reporter confirms. The issue gets the alpha request below.

- **Claims.** Without a test that reproduces the reporter's problem, or their confirmation, never
  write that it is fixed: "This should fix it, but we couldn't verify it on your setup." A hard claim
  is allowed only when a concrete test reproduces the problem and passes (or we verified it on a setup
  we have), and the comment names that test (its file and test name) or setup. Either way the comment
  asks the reporter to confirm and the issue stays open for their answer.
- **Versions.** `X.Y.Z-alpha.<N>.<build>`: `X.Y.Z` is the version the fix would ship in, `N` the
  issue (or pull request) number, `build` 1, 2, 3, … for each new alpha of that issue. Builds already
  published: `npm view astro-electron versions --json | grep -- "-alpha\.<N>\."` and
  `gh release list -R Igloczek/astro-electron --limit 100 | grep -- "-alpha\.<N>\."`. The build
  thread publishes it ("Alpha release steps" in `AGENTS.md`); triage never publishes.
- **Tracking.** The issue carries the `awaiting-confirmation` label while we wait (on the alpha path
  its fix pull request too). Find every waiting item with
  `gh issue list -R Igloczek/astro-electron --label awaiting-confirmation` and
  `gh pr list -R Igloczek/astro-electron --label awaiting-confirmation`. The date of the latest request
  or reminder comment starts the 7-day wait.
- **Confirmed** (the reporter or another affected user says it works on their setup): remove the
  label. For an alpha, route the confirmation to `Chief of staff`, which has the pull request merged
  and released; a confirmation of an alpha does not trigger the star request, their confirmation of
  the stable release does. For a verified stable release, close the issue and follow "Confirmed fixes
  and the star request".
- **Still fails:** keep the label and route the details to the build thread. On the alpha path that
  means a new build of the same issue and the next alpha request with the new version. After a
  verified stable release it means our test missed something about their setup: the follow-up is
  unverified (alpha only) unless a new red-first test captures the difference.
- **No reply after about 7 days:** post the reminder below once. On the alpha path, then post nothing
  more and leave the issue and pull request open with the label; the daily sweep lists it, and
  `Chief of staff` escalates it to the maintainer. Never merge on the assumption that it works. After a verified
  stable release, about 7 days after the reminder, close the issue with the no-reply close comment
  below (no escalation: the test is the proof).

Fixed, verified (a new comment once the stable release is published; replace the version, the test
and the summary):

```markdown
<!-- triage-agent -->

> 🤖 **AI agent reply.** This is automated delivery, not the maintainer. They may check this issue later.

Fixed in 1.2.0, verified by `test/unit/example.test.js` ("<test name>"), which reproduces the problem
you reported and passes with the fix. Please confirm it works on your setup:

    npm install astro-electron@1.2.0

What changed: <one sentence in user language>. If it still fails, please reply with the full error
output and the versions from `npm ls astro electron astro-electron`.
```

When we verified it on a setup we have instead of a test, name that setup ("verified on Windows 11
with Electron 44.12.2") in place of the test.

Alpha request (a new comment for each build; replace the version and the summary):

```markdown
<!-- triage-agent -->

> 🤖 **AI agent reply.** This is automated delivery, not the maintainer. They may check this issue later.

This should fix it, but we couldn't verify it on your setup. Please install the test build and let us
know if it works:

    npm install astro-electron@1.2.0-alpha.60.1

What changed: <one sentence in user language>. If it still fails, please reply with the full error
output and the versions from `npm ls astro electron astro-electron`. We'll merge and release the fix
once you confirm it works.
```

An alpha is only for a fix we could not verify ourselves; when a test reproduces the problem, use the
verified fast path and its comment instead.

Reminder (once, about 7 days after the latest request with no reply):

```markdown
<!-- triage-agent -->

> 🤖 **AI agent reply.** This is automated delivery, not the maintainer. They may check this issue later.

@<login> a friendly reminder: when you have a moment, could you try
`npm install astro-electron@1.2.0-alpha.60.1` and tell us whether it fixes the problem? We're keeping
this open until we hear it works on your setup.
```

After a verified stable release the reminder names `astro-electron@X.Y.Z` instead. Its no-reply close
(about 7 days after that reminder, then close the issue):

```markdown
<!-- triage-agent -->

> 🤖 **AI agent reply.** This is automated delivery, not the maintainer. They may check this issue later.

Closing this, since `<test file>` ("<test name>") still covers the problem and 1.2.0 ships the fix.
If it still happens for you on 1.2.0 or later, reply here with the full error output and the versions
from `npm ls astro electron astro-electron`, and we'll reopen it.
```

## Confirmed fixes and the star request

When we have solved someone's problem (a bug fix in a stable release, an answered question or a
working workaround) and they confirm it works ("works now", "thanks, all good"), reply once to that
confirmation:

1. **Who.** The person confirming their own problem is solved: the reporter, or another user who said
   in the thread that they had the same problem. No ask for the maintainer (`Igloczek`), a bot
   (`gh api "users/$LOGIN" --jq .type` prints `Bot`), or a confirmation made on someone else's behalf.
2. **What counts.** Our fix, answer or workaround solved it, and they say so plainly. A problem they
   solved themselves or that stopped reproducing, a partial confirmation ("mostly works, but…",
   handled as a follow-up), a "thanks" that does not say it works, or a merged contribution does not
   count.
3. **When.** Only after their confirmation, and only in reply to their first confirmation that counts
   under 2 and 3 (if an agent already replied to that one, post nothing; routing per "Follow-ups"
   still applies). A bug fix counts once they confirm it on the released version that ships it, so
   the order is: release, "Fixed in X.Y.Z" comment, their confirmation, then this reply. A
   confirmation of an unreleased branch or an alpha build is a follow-up (route it as above) and does not
   trigger the ask. A workaround or an answer counts as soon as they confirm it works. Never ask in the
   fix pull request, the release comment or the "Fixed in X.Y.Z" comment.
4. **Check, with `LOGIN` set to their exact login.** Asked before, in any issue, pull request or
   discussion of this repository (each prints the comment URL if so):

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

5. **Reply.** The run handling the confirming comment posts the reply, also on a closed issue (do not
   reopen it); routing the confirmation per "Follow-ups" still applies. One comment per person,
   starting with `@<login>`; never ask a group. If they were never asked and have not starred the
   repository, thank them and ask once, with the hidden marker carrying their exact login so the
   check above finds it:

   ```markdown
   <!-- triage-agent -->

   > 🤖 **AI agent reply.** This is automated delivery, not the maintainer. They may check this issue later.

   <!-- star-ask: <login> -->

   @<login> glad it's working, thanks for confirming! If the project is useful to you, a ⭐ on the repo
   would be much appreciated: it helps others find it and shows that it's actively maintained.
   ```

   Replace both `<login>` with their login. If they already starred it or were asked before, just thank
   them, with no marker and no mention of stars. Help never depends on a star; never repeat the ask,
   follow up on it, or edit an earlier comment to add it.
