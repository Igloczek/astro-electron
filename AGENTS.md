# AGENTS.md

`astro-electron` is an Astro integration that builds desktop apps with Electron. It wires [vite-plugin-electron](https://github.com/electron-vite/vite-plugin-electron) into Astro, builds `src/electron/main.ts` and `preload.ts` into `dist-electron/`, and rewrites the static build so Electron can load it from `dist/` over `file://`.

## North star and autonomy

An Astro site becomes a working Electron desktop app with one integration line. It keeps working across Astro, Electron and `vite-plugin-electron` upgrades, and when it can't, the failure says clearly what is wrong and what to do.

This is a small build integration, not a nuclear plant: in the worst case a user pins the previous version. The maintainer does not want to study every routine request or dependency bump.

**Default to 99% automation.** Agents own decisions, implementation, pull request review, merging and releases, steered by the **Chief of staff**, without asking the maintainer, as long as a change:

1. **is not breaking** (existing `astro.config` integration blocks, `src/electron/*` layouts, build output and scripts keep working unchanged),
2. **does not drastically change UX** for existing users (opt-in options or clear, non-disruptive refinements), and
3. **cannot make quality worse** (proven by red-first tests and the full local checks; no brittle hacks, leaked secrets or bloat).

Everything else is a maintainer decision ("Who decides what ships").

## What matters

- **`astro dev` and `astro build` work with Electron, with no extra setup** beyond the README: the dev server starts Electron with `VITE_DEV_SERVER_URL`, and a built page loads with its styles, scripts, `/public` assets and preload script.
- **Every supported Astro and Electron release works.** The published peer ranges are `astro >=7.4.14` and `electron >=43.8.4`, with `engines.node >=22.23.4` (Astro's own requirement). CI runs the Electron fixture with the oldest (`test/oldest-supported.json`) and the newest (`astro` and `electron` pinned in `devDependencies`) versions. Changing the published ranges is a release decision, not a side effect of a fix.
- **The public API stays stable:** the integration options and their defaults, the `src/electron/main.ts` / `preload.ts` layout, the `dist-electron` output, the `/astro-electron` build base with its rewrite to relative paths, and the `/public` path convention. Changing any of them is a breaking change.
- **Stay a thin layer over vite-plugin-electron.** Options are forwarded as they are; vite-plugin-electron's own defaults apply unless the project sets an option.

## What doesn't matter

- Packaging, signing, installers and auto-update. That is Electron Forge's or electron-builder's job.
- Server output (`output: "server"`) and adapters. Electron loads a static build.
- Package managers other than npm and Yarn Classic. Electron's install does not work reliably with them.

## Project map

- `src/integration.js`: the whole integration (plain ES module with JSDoc types, published as is).
- `test/unit/`: `node:test` unit tests. `helpers.js` replaces `vite-plugin-electron/simple` with a recording fake (module mocks), so each file runs in its own process.
- `test/fixture/`: a minimal Astro app with `src/electron/main.ts` and `preload.ts`. Its main process loads each page, prints `E2E_PAGE` results and exits.
- `test/oldest-supported.json`: the oldest Astro and Electron versions CI tests (the floors of the peer ranges).
- `scripts/integration.mjs`: packs the package, installs it into a temporary copy of the fixture with the requested versions, runs `astro build` + Electron and `astro dev` + Electron (under `xvfb-run` without a display) and checks the results.
- `scripts/verify`: the single verification entrypoint, used by CI and the publish workflow.
- `.agent/`: project memory (see "Project memory").
- `.github/workflows/`: `ci.yml` (static checks plus the oldest/newest fixture matrix), `codeql.yml`, and `publish.yml` (npm trusted publishing from an `X.Y.Z` tag on `master`).

## Local checks

Requirements: Node.js 26 with npm, and `xvfb-run` on Linux without a display.

```sh
npm ci --ignore-scripts
scripts/verify                          # everything CI runs: static checks, unit tests, both fixture legs
scripts/verify --static                 # format, lint, typecheck, unit tests
scripts/verify --integration oldest     # one fixture leg (newest by default)
scripts/verify --integration newest --astro 6.4.8 --electron 44.12.2
```

`ASTRO_VERSION` and `ELECTRON_VERSION` override the versions as well. Both legs run on the current Node.js.

Every push must be green locally first: run the full `scripts/verify` on the exact commit you push, with a clean working tree. Don't use CI as a test loop.

## Working rules

- Code changes go through a PR. Fix a bug by adding a failing test first, then the fix.
- Link issues with `Refs #N` in pull request bodies and commit messages, never a closing keyword (`Fixes`, `Closes`, `Resolves` and their variants): GitHub would close the issue on merge, before a release and before the reporter confirms. A reviewer rewrites any closing keyword in a pull request body, and in the squash commit message, to `Refs #N` before merging.
- Behaviour that depends on Astro, Electron or vite-plugin-electron needs coverage in the fixture, not only in unit tests: the unit tests use a fake vite-plugin-electron.
- Keep test files independent: no shared temporary paths or global state across files.
- Update `CHANGELOG.md` (`Unreleased`) with every user-visible change, and the README when the public API or setup changes.
- Releases are tagged `X.Y.Z` without a `v` prefix or a prerelease suffix, matching `package.json`'s version. There are no alpha, beta or other prerelease builds, and users never get a build of an unmerged branch.
- A fix for a user-reported issue merges and ships stable at once when a red-first test reproduces the reported failure. A bug we can't reproduce gets no fix and no claim: we ask the reporter for a minimal reproduction first ("Reported bugs: reproduce first, then ship").

## Chief of staff

A standing pinned thread titled `Chief of staff` owns day-to-day delivery for this repository. It makes sure the job gets done; it does not do the job itself. It watches `master` CI after every push and release (a red check is never harmless) and has each failure fixed, reviews and merges pull requests, decides on proposals, launches and steers build threads, has releases cut and checks their result, has confirmed issues closed, and settles finished threads.

The machinery around it (scheduled and webhook tasks in this project):

- **`Chief of staff (daily sweep)`**, daily at 09:30: open issues and pull requests (with every `needs-repro` and `awaiting-confirmation` issue, and whether its one reminder is due: "Reported bugs: reproduce first, then ship"), pre-release clutter and merged changes users get that have no release yet and no in-progress work justifying the hold ("Releases"), `master` CI, threads still running, the upstream watch, security alerts and the supported floor ("Dependencies, security and upstream"), and notes missing from project memory ("Project memory").
- **`Issue triage (GitHub webhook)`**: one `Triage #N` thread per issue event, following the issue triage agent's procedure and [`.github/triage.md`](.github/triage.md).
- **`PR review (GitHub webhook)`**: one `PR #N` thread per pull request opened by anyone but the maintainer, Dependabot included.
- **`Weekly maintenance (Wednesday)`**, Wednesdays at 10:30: a refactor round over what merged that week and nearby debt (non-breaking, test-first, no API change without a council) and over stale project notes ("Project memory"), dependency bumps, a security audit and the upstream review. It has no release step of its own: anything it merges that users get ships right after merge like any other change ("Releases").

Rules:

- **`Chief of staff` delegates every hands-on task.** It writes no code or docs (not even `AGENTS.md`), does no release work, posts no GitHub comments, fixes no CI and runs no investigation or council itself. Each such task runs in its own top-level worktree thread (`thread_launch`) or a scheduled task, never as a `delegate_task` child of `Chief of staff`: stopping that thread kills its children. Every brief includes the report-in step below.
- **What `Chief of staff` keeps:** reading threads, pull requests, CI and issues; deciding; briefing and steering threads; reviewing hand-offs and each pull request's design and diff; merging a reviewed pull request whose checks pass (and, for a user-reported issue, whose fix is proven by a named red-first test that reproduces the reported failure); settling threads; talking to the maintainer and to the sister project's `Chief of staff`.
- **Every thread reports in only when it matters.** Each `Triage #N`, `PR #N`, build, worker and sweep thread messages `Chief of staff` (`t3_thread_send`) only when it is finished, blocked, failed or needs a decision, in one or two lines: thread link, issue or pull request, result or question (and the council record for an API change). No start messages, acknowledgements or chatter.
- **`Chief of staff` follows threads without polling.** It keeps `t3_thread_wait` on the threads it follows so their end wakes it, and acts on what it sees: steers drift from these rules (including an API change without a council), stops duplicated work, merges what is ready, revives a failed thread. Before launching any work it reads the current threads.
- **Check in on long builds.** A build still running after about 30–35 minutes gets read and steered, or stopped when the work is wasted, instead of waited on.
- **Never wait on a pull request you haven't looked at.** Before ending a turn, and before saying you are waiting for something, run `gh pr list -R Igloczek/astro-electron --state open` and read the latest state of every thread and issue you depend on. Hand-off messages can be missed: a thread that settles on hand-off drops out of the open-thread view.
- **Settle finished threads.** Any thread that has delivered its work and has nothing left to do (merged, released, answered or handed off with no open maintainer decision) settles itself at the end of its turn (`t3_thread_organize` with `action: "settle"`). `Chief of staff` settles any it finds finished and has their clean worktrees removed.

### Sister project

`Igloczek/astro-bun-adapter` runs under the same rules with its own `Chief of staff`. Whenever the maintainer gives either `Chief of staff` a new rule, correction or way of working, that `Chief of staff` sends it to the other in the same turn, unprompted (`t3_thread_send`): the instruction in the maintainer's words, what changed (commit SHAs, scheduled-task changes) and what the other must do. The other adopts it and replies with its own commits. The maintainer never has to say "send this to the other one". Only project-specific instructions stay local.

Locate the other `Chief of staff` live every time: `t3_environment_links`, then `t3_project_list` and `t3_thread_list` with `settled: false` and `titleContains: "Chief of staff"` across the local and every reachable linked environment, and pass its `environmentId` and `threadId`. Never use a hardcoded, cached or remembered thread id (threads move between machines and get replaced), and never send to a settled thread.

## Project memory

Facts and decisions that the code and this file do not hold (why the project exists, past decisions and their reasons, pending maintainer questions, recurring support answers, toolchain traps) live in `.agent/knowledge/` and `.agent/decisions/` (one decision per file, named `YYYY-MM-DD-<topic>.md`). `iglo.memory` indexes them into `.agent/memory-vectors/` (committed); `.agent/memory-index/` is a local cache and stays ignored.

- **Search before guessing or asking.** Before assuming a project fact or asking the maintainer, search memory (`memory_search`, or `iglo.memory search "<question>"`), then open the cited file: a hit can be stale, and the file and the code win over the snippet.
- **Record what you learn in the same PR.** A decision and its reason, a lesson from a bug or a failed approach, a support answer that will come back: add or update a note in `.agent/knowledge/` (facts) or `.agent/decisions/` (decisions). One fact per file; rules stay in `AGENTS.md`. A pending question is a knowledge note marked pending, not a decision; once decided, record the decision and update the note.
- **Re-index after editing notes.** Run `iglo.memory prepare` and commit `.agent/memory-vectors/` with the notes.
- **Daily upkeep.** The daily sweep adds a note for every merged decision, scope call, toolchain trap or upstream quirk that has none yet, in a small pull request under the same rules.
- **Weekly upkeep.** The Wednesday refactor round prunes and corrects stale notes: a pending note whose question was decided becomes a decision (and the note says so), and a note that contradicts the code or this file is fixed or removed. Then it re-indexes and commits `.agent/memory-vectors/`.
- **Public repository.** Notes ship with the package's repository and are sent to an embedding API. No secrets, tokens, private data about the maintainer or users, machine names, hostnames, IPs or home-directory paths. Links to public issues and pull requests are fine.
- **Pass it on.** Every brief `Chief of staff` and the scheduled runs write for another thread includes these four rules.

## Every bug improves the test suite

A bug that reached a user is also a bug in the test suite: the suite let it through. Fix both.

- **Red first.** Before fixing, write a test that reproduces the bug and fails on the current code: a unit test in `test/unit/` for the integration's own logic, or a case in the Electron fixture (`test/fixture/`, run by `scripts/integration.mjs`) when the bug lives in the real Astro + Electron build or dev flow (the unit tests use a fake vite-plugin-electron). See it fail, then fix and see it pass. A test that was never red proves nothing.
- **Find the gap, not only the case.** Ask why the suite missed it (an Astro or Electron version it never ran on, an option combination, `dev` versus `build`, a base path or nested route, Windows paths) and close that gap for the whole class.
- **Never weaken the suite to pass.** Do not delete, loosen or skip a test to make a change pass. A flaky test is a bug of its own.
- **Report what testing turns up.** Fix extra problems in scope; name the rest in the hand-off instead of fixing them silently or leaving them unmentioned.
- The hand-off names the test that was red before the fix and the gap it closes.

## API changes go through a council

The public API is everything a user's project writes or depends on: the integration options and their defaults (`main`, `preload`, `renderer` and what is passed through to `vite-plugin-electron`); the expected `src/electron/main.ts` / `preload.ts` layout; the `dist-electron` output and any other generated files; the `/astro-electron` build base with its rewrite to relative paths, the `/public` path convention, and the supported Astro, Electron and `vite-plugin-electron` ranges. "What matters" lists the same surface. An API lives for years and cannot be taken back without breaking someone, so no API shape ships on one agent's judgement. No option bolted on beside a similar one, magic values, or a shape that only fits the one issue that asked for it.

- **Any agent that adds or changes the API convenes a council before building it**, whether it is triage proposing a shape, a build thread or the weekly run. `Chief of staff` delegates the design and its council to a new thread. The council is `delegate_task` with `target: {providerInstanceId: "claudeAgent", model: "claude-opus-5-5", options: {effort: "high"}}` and `role: "review"`, briefed with the problem, the request, the code and the existing options around it, not your conclusion.
- **Adversarial rounds until no objection stands.** The reviewer attacks the proposal: consistency with existing options and with `vite-plugin-electron`, edge cases, naming, a second or third request in the same area, what a user would get wrong. Answer each objection or change the design and send the revision back to the same reviewer. When you cannot agree, it goes to the maintainer (bucket 3).
- **Nothing reaches users before the council.** Don't post an API shape on GitHub, build it or merge it before the council agreed. The council record (who reviewed, which objections changed the design) goes in the hand-off to `Chief of staff`, never into standing docs. `Chief of staff` does not merge an API change without one.

## Who decides what ships

1. **Agents decide, merge and ship (~99% of work).** Bug fixes (for a user-reported issue, once a red-first test reproduces it: "Reported bugs: reproduce first, then ship"), docs, dependency bumps that are safe drop-ins, internal refactors and non-disruptive refinements, proven by red-first tests and `scripts/verify` on the exact head.
2. **Agents decide after a council.** New or changed API ("API changes go through a council") that is additive and non-breaking.
3. **The maintainer decides (~1%).** Build or propose it, then stop and ask, when a change is breaking, drastically changes UX, risks quality, needs a major version, narrows a supported Astro / Electron / `vite-plugin-electron` range existing users rely on for any reason other than security (dropping old versions for convenience, an API break), or is an API question the council could not settle.

**Security-only floor raises are the agents' own call.** Raising a peer floor (or `engines.node`) only to exclude releases with published security advisories is decided and shipped by agents without asking the maintainer, as a minor release, followed by a one-line note to `Chief of staff`. It is never escalated ("Floor versus advisories").

**Escalation happens only in the `Chief of staff` thread, never on GitHub:** the problem in a short paragraph written for a user, the options, a recommendation, what is proven and what is not, and one question the maintainer can answer yes or no.

## Communication on GitHub

- **Mark every agent comment.** Every GitHub comment an agent posts (triage, build, review, release) is posted from the maintainer's account, so it starts with:

  ```markdown
  <!-- triage-agent -->

  > 🤖 **AI agent reply.** This is automated delivery, not the maintainer. They may check this issue later.
  ```

  (Triage runs may say `automated triage`.) Never post an unmarked comment as an agent.

- **Notify, don't rewrite.** GitHub notifies new comments, not edits. News (a release, a request to test, a close other than the silent close after a confirmed fix) and any update after someone replied goes in a new comment; never edit a posted comment to add news.
- **Lead the communication.** Every comment states a concrete result and the next step: what shipped (version), the exact command or config to try, and what to send back. No "an agent is working on it" or "will update when released": if nothing concrete has happened yet, post nothing. The one exception is the final thank-you for a confirmed answer or workaround below.
- **Claim only what is verified.** We say a reported bug is fixed only when a concrete test reproduces the reporter's problem and passes with the fix in a published stable release; the comment names that test and still asks the reporter to confirm it works on their setup, and the issue stays open until they do ("Reported bugs: reproduce first, then ship"). Without such a test we claim nothing: no "should fix it", no guessed fix and no test build, only a request for a minimal reproduction.
- **The star ask is the last comment in the thread.** For a bug fix the release ships before the reporter confirms, so the release comment is the final comment: right after the release it says the release with their fix is live (X.Y.Z), links the release page (`https://github.com/Igloczek/astro-electron/releases/tag/X.Y.Z`), gives `npm i astro-electron@X.Y.Z`, names the verifying test, asks them to confirm on their setup and says what to send if it still fails. When they later confirm, the issue closes as completed with no further comment. For an answered question or a working workaround, the final comment is the thank-you after they confirm it works, and then the issue closes. If the person has not starred the repository and was never asked before, that final comment ends with one short, polite sentence asking for a ⭐ with a direct link to `https://github.com/Igloczek/astro-electron`. At most once per person, never at confirmation time for a bug fix, never in the fix pull request or a reproduction request, never to the maintainer or a bot, never as a condition for help, and no follow-ups. If they already starred it or were asked before, there is no ask. The procedure, the exact checks and the templates are in [`.github/triage.md`](.github/triage.md) ("The final comment and the star request"). Why: the project is free, and stars are the most visible public sign of its quality and of its support; asking once, with the fix live, keeps the ask from getting in the way of the help.
- **Never merge an external pull request silently.** Post a marked comment thanking the contributor, saying what happened and the version it ships in.
- Pull request descriptions stay short; hand-offs, reviews and escalations go to `Chief of staff`, not GitHub.

## Reported bugs: reproduce first, then ship

Issues kept getting "fixed" and then reopened by a reporter who still had the problem. npm packages are easy for us to test, so we fix a reported bug only once we can reproduce it, and we never hand users builds of unmerged branches. Which path applies depends only on whether we can reproduce the failure, never on how urgent the issue is.

- **Reproduced: fast path.** A red-first test (unit test or fixture case) reproduces the reported failure and passes with the fix. The pull request merges once reviewed and green and ships at once as a stable patch ("Ship right after merge"). Right after the release, the issue gets the final marked release comment (template in [`.github/triage.md`](.github/triage.md)): the release with their fix is live, the release page link, `npm i astro-electron@X.Y.Z`, the test that verified it, a request to confirm on their setup and what to send if it still fails, and the star ask where it applies; plus the `awaiting-confirmation` label. It stays open until they (or another affected user) confirm it works; then it closes as completed with no further comment, so the star ask stays last. No reply: one reminder after about 7 days (only when the release comment carried no star ask, so an ask stays the last comment), then the issue stays open with `awaiting-confirmation` and the daily sweep lists it. No escalation: the test is the proof.
- **Not reproduced: ask for a reproduction.** When the failure depends on something we can't reproduce from the report (an OS, version, configuration or project we don't have), we don't guess a fix or claim anything. The issue gets a marked comment asking for a minimal reproduction (a small repository or a StackBlitz project, with the exact commands and versions; template in [`.github/triage.md`](.github/triage.md)) and the `needs-repro` label, and stays open. Once a test reproduces it from what they send, it takes the fast path above. No reply: one reminder after about 7 days, then the issue stays open with `needs-repro` and the daily sweep lists it. Silence is never escalated to the maintainer.
- **Still fails after a release:** a report that the released fix still fails is a new bug in the suite (the test missed something about their setup). It takes the same two paths: a new red-first test that captures the difference, or a reproduction request.
- **Agents close only junk.** Agents never close an issue on a timer or for lack of a reply. They close an issue only when the reporter (or another affected user) confirms our fix, answer or workaround solved it, or when it makes no sense: spam, off-topic, not about this project, or a duplicate (closed with a marked comment linking the original). Every other close is the maintainer's decision. Issues closed before this rule (2026-12-13) stay closed: agents don't reopen or re-audit them, and reopen one only when its reporter replies that it still fails. Any check for wrongly closed issues (the daily sweep included) looks only at closures from 2026-12-13 on.
- **Not affected:** Dependabot, internal refactors, and anything not tied to a user-reported issue keep the normal flow (merge when reviewed and green, then ship stable right after merge when users get the change: "Releases").

## No red CI

"Local checks" applies to every push: the full `scripts/verify` on the exact head, clean tree. Squash or rebase first, then verify once more. A red CI run after your push is explained in the hand-off to `Chief of staff`: which check, why the local run missed it, and what closes the gap.

## Releases

This is an npm library: updating costs users nothing beyond an install, so changes ship as soon as they are merged. There is no weekly release.

- **One channel.** npm `latest`, from an `X.Y.Z` tag on `master`. There are no alpha, beta or other prerelease builds, and no builds of unmerged branches for users. `publish.yml` publishes only a tag that is exactly `X.Y.Z`, matches `package.json`'s version and is on `master`.
- **No pre-release clutter.** The daily sweep checks `npm view astro-electron versions --json`, `npm view astro-electron dist-tags`, `gh release list -R Igloczek/astro-electron` and `git ls-remote --tags origin`. Agents delete any leftover GitHub beta or other pre-release and its tag when found: `gh release delete <tag> -R Igloczek/astro-electron --cleanup-tag --yes` (or `git push origin :refs/tags/<tag>` for a bare tag). Agents can't clean up npm: they only have trusted publishing (`npm publish` from `publish.yml`), not `npm unpublish`, `npm deprecate` or `npm dist-tag rm`. An npm version with a prerelease suffix (`X.Y.Z-…`) or a dist-tag other than `latest` is escalated to the maintainer through the `Chief of staff` thread, and the maintainer removes it by hand. Stable `X.Y.Z` versions and releases are never deleted.
- **Ship right after merge.** Every merged change users get from the published package (`src/`, runtime `dependencies`, `peerDependencies` ranges, `engines`, the packaged `files`) is released right after its pull request merges: bug fixes, dependency bumps, features, refactors that touch shipped code and security-only floor raises alike. Patch by default; minor when it contains a feature or a security-only floor raise ("Floor versus advisories", followed by a one-line note to `Chief of staff`); major only with the maintainer's approval (bucket 3). For a user-reported bug, "confirmed working" means the red-first test that reproduces the reported failure passes; it merged because of that test.
- **Hold only for work already in progress.** If work on another issue or pull request is already in progress and can ship in the same release, the merged change waits for it and both ship together in one release. Never hold for work that hasn't started. The daily sweep flags merged changes users get that have no release and no in-progress work justifying the hold.
- **Changes users don't get need no release.** CI, `devDependencies`, tests and repository-only docs ride along with the next release.
- **After a release that ships a fix for a reported issue,** the issue gets the final marked release comment (the release with their fix is live, the release page link, `npm i astro-electron@X.Y.Z`, the test that verified it, a request to confirm and what to send if it still fails, and the star ask where it applies) and the `awaiting-confirmation` label (template in [`.github/triage.md`](.github/triage.md)).
- **Release steps:**
  1. One commit that turns `CHANGELOG.md`'s `Unreleased` section into `## X.Y.Z - YYYY-MM-DD` and sets the `package.json` `version`.
  2. `scripts/verify` on that commit, then push it to `master`.
  3. Tag `X.Y.Z` (no `v`: `publish.yml` rejects it) and push the tag by name (`git push origin X.Y.Z`, never `--tags`).
  4. `gh release create X.Y.Z -R Igloczek/astro-electron` with short notes in user language, in the style of 0.6.2 and 1.0.0: an optional one-line lead ending in a colon, plain `- ` bullets saying what changed for the user (upgrade advice for a breaking release is a bullet too), then `See [CHANGELOG.md](https://github.com/Igloczek/astro-electron/blob/X.Y.Z/CHANGELOG.md).` linking the tag, without an anchor. No bold, no headings. A single small change gets one plain sentence, as in 0.6.1.
  5. The tag runs `.github/workflows/publish.yml`, which publishes with npm trusted publishing.
  6. Done means `npm view astro-electron version` shows `X.Y.Z` and `master` CI is green.
- **Close fixed issues only after the release that ships the fix, and only once the reporter (or another affected user) confirms it works on that release,** by closing it as completed with no further comment: the release comment, with the star ask where it applies, stays the last comment ("Communication on GitHub"). A shipped fix nobody has confirmed stays open with `awaiting-confirmation`. Never close an issue on a timer, and never without a comment except this one case, where the release comment already said everything.

## Dependencies, security and upstream

- **Dependabot** version updates (weekly; dev dependencies grouped, with `astro` and `electron` in their own pull requests; GitHub Actions grouped) and security updates are on since 2026-12-11. Its pull requests are reviewed by a `PR #N` thread and merged when `scripts/verify` passes on their head and the bump is a safe drop-in.
- **Astro, Electron and `vite-plugin-electron` across a minor or major** get an upstream review, not a blind merge: read the changelog, run the full checks on the oldest and newest supported versions (`scripts/verify`, and `scripts/verify --integration newest --astro <version> --electron <version>` for a version not yet pinned).
- **Security:** `npm audit` on the lockfile, `gh api repos/Igloczek/astro-electron/dependabot/alerts`, and the code-scanning and secret-scanning alerts.
- **Floor versus advisories:** the daily sweep and the weekly run compare the floors in `peerDependencies` (and `engines`, if present) with the patched versions of advisories against supported Astro, Electron and `vite-plugin-electron` releases, including advisories reachable only through an opt-in setting or app code. This repository's alerts and `npm audit` are not enough: also read each upstream repository's published advisories (`gh api "repos/withastro/astro/security-advisories?state=published&sort=published"`, and the same for `electron/electron` and `electron-vite/vite-plugin-electron`) and compare every affected range against the declared floor. A supported release with a known advisory means the floor rises to the lowest release with no known advisory, and agents do it without asking: `Chief of staff` launches a build thread that updates `peerDependencies`, `test/oldest-supported.json`, `engines.node` if the new floor requires it, the README "Supported versions" (with the previous minor line to stay on), `CHANGELOG.md` with the advisory IDs, and a decision note, runs the full checks, and ships it at once as a minor release. `Chief of staff` then tells the maintainer in one line. A floor cannot exclude an affected range above it (such as Electron 44.0–44.9); those are listed in the README and `supported-version-ranges.md`, not encoded in the range, with the advice to use the latest patch of a line.
- **Upstream watch:** the daily sweep checks new Astro, Electron and `vite-plugin-electron` releases from the last 24 hours (`npm view <pkg> time --json`, Electron's GitHub releases and its breaking-changes doc). Anything that could affect us gets its changelog read and the fixture run locally against it (`scripts/verify --integration newest --astro <version> --electron <version>`), and a build thread when a fix is needed or something new in scope can be supported.
- There is no scheduled CI cron: agents run these checks locally.

## Repository and secrets

- Every writing `gh` command passes `-R Igloczek/astro-electron`, and every `gh api` write names `repos/Igloczek/astro-electron/...`.
- No secrets (npm tokens, credentials, personal paths) in commits, logs, test fixtures or GitHub.

## Standing docs

`AGENTS.md`, `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md` and `.github/triage.md` record what is true and why, never how it was decided: no reviewer models, council rounds or agent process. That record belongs in the hand-off to `Chief of staff`.
