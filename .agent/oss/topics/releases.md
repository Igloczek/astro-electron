# Releases

## When a release ships

There is no release cadence and no scheduled release.

- **A stable release ships right after a fix is confirmed.** Confirmed means the reporter confirmed
  it on its alpha, or, where no alpha is needed (the `npm` channel, or a fix on the
  direct path: [reported-fixes](reported-fixes.md)), our red-first repro test passes. Then the pull request
  merges, its merge commit is recorded in the issue's ledger (`item <N> commit original --sha`: the
  gate names a release only if it contains that commit; when it is missing and no `Refs #N` pull
  request is still open, `final` takes the merged, non-revert `Refs #N` one the release contains if the
  confirmed build or there being only one identifies it, and otherwise refuses), and the
  release is cut at once, by the thread that merged it, [holding the release lock](#one-release-at-a-time).
  Then nudge each `Refs #N` issue (`oss_issue.ts nudge N --why "released"`); its run posts the next
  comment.
- **Every other merged change users get ships the same way**, right after it merges: our own fixes,
  features, docs users read with the package, a raised floor, dependency changes users receive.
- **Changes users don't get need no release of their own** (CI, tooling, tests, dev dependencies,
  repository-only docs, invisible refactors). They ride along with the next release.
- **Hold only for work already in progress.** When work on another issue is already in progress and
  can ship in the same release (a pull request being built or reviewed now that can merge right
  away), the confirmed or merged change waits for it and both ship together. Never hold for work
  that hasn't started, nor for an alpha that waits for a user's answer. The thread that merges
  decides a hold; the daily sweep flags every merged user-facing change with no release and nothing in
  progress to join, and has it released.
- **No betas.** The default branch is only ever released as stable; never publish a beta or other
  pre-release of it. The only pre-releases are alphas ([alphas](alphas.md)), on channels that have
  them. Leftover betas are pruned ([pruning](pruning.md)).

## One release at a time

Builds merge and release on their own, so two could pick the same version. From before a merge that
ships until its release is published, a thread holds the project's lock on this machine. One command
does every step; it changes the lock from `$1` to `$2` only if it still is `$1`, else it fails:

```sh
L=~/.local/state/oss-autopilot/release-<repository name>
swap() { flock "$L.flock" sh -c '[ "$(readlink "$1" || echo free)" = "$2" ] && ln -sfnT "$3" "$1"' sh "$L" "$1" "$2"; }
```

- **Take it:** `swap free <your thread id>`. Fetch only after that, and check the merge and the
  version against the fresh default branch.
- **It is taken:** `readlink "$L"` names the holder. While that thread works, or waits on its release's
  checks, arrange your own wake (`schedule_task`, 15 minutes) and try again; don't message it. When it
  is done, failed or idle with nothing to publish: `swap <its id> <your id>`.
- **Give it back:** `swap <your id> free` once the release is out, or when you give up. If it fails,
  someone took over: publish nothing. Check `readlink "$L"` is still you right before you tag.
- **Never hold it while you wait for other work.** To ship your merge together with another pull
  request, merge, tell that one Build that it ships both, and give the lock back.
- The [sweep](../programs/sweep.md) takes it for its own merges and releases the same way.

## Version

The channel profile gives the numbering. A major version is always the maintainer's call
([autonomy](autonomy.md), bucket 3). Every release hand-off states the bump and why.

## Mechanics

The project's own release steps are in `{config.release.doc}`; `{config.release.command}` is the
short form. Whatever the project's tooling, these hold:

- A release commit sets the version and adds the `CHANGELOG.md` section in user language
  (`Added` / `Changed` / `Fixed`, crediting reporters and contributors), and passes the full
  `{config.verify}` and the regression guard `{config.guard}` (real-path tests, changed code
  covered: [issue-ledger](issue-ledger.md)) before it or its tag is pushed.
- Check the tag is free (`git ls-remote --tags origin <tag>`): `gh release create` on an existing
  tag publishes that old commit and no release run follows. Push the tag by name, never `--tags`.
- **Never move or reuse a pushed tag**, and never reuse a version. Stable tags and releases are
  never deleted. If a stable release run fails, fix it on the default branch and release the next
  patch.
- **Release notes** are short and in user language: what changed for users, no internal jargon, no
  agent process. Generated notes (a pull request list) are never left in place. Match the style of
  the project's last hand-written releases; the project's release doc may fix it.
- **Done** is defined by the channel profile (the published version is visible where users get it,
  marked Latest where that applies) plus a green default-branch CI after the release. Check it.

## After the release

- Every issue the release fixes gets `oss_issue.ts nudge N --why "released <tag>"`; its workflow
  posts the next comment in the order of [reported-fixes](reported-fixes.md), through the gate:
  after a confirmed alpha, the [final comment](final-comment.md) that closes it (`final`); after a
  direct-path or npm release, `fixed-in`; [our own issue](closing.md#our-own-issues), `own-done`. An
  issue the release should fix but its reporter hasn't confirmed stays open, and a release
  containing a related commit is never by itself a reason to comment.
- An external contributor's merged pull request gets its thank-you with the shipped version
  ([external-prs](external-prs.md)).
- Run the pre-release prune ([pruning](pruning.md)) until `oss_issue.ts audit` lists no
  `stale-prerelease` except a superseded alpha its reporter said they are still testing; an issue
  whose announced build was deleted gets a nudge (`--why "build removed"`) only when no marked
  comment posted after both that build's announcement and the reporter's latest comment saying
  they still run it names the build to use now, and its reply points to that build.
- Run `oss_issue.ts audit --since <release day>`. A `post-outside-workflow`, `final-without-gate`
  or `closed-without-gate` finding is a release failure: report it to `Chief of staff` at once,
  and nudge each issue so its run corrects it.
- Anything the project's release doc adds (for example a tracking issue for upstream reporters).
