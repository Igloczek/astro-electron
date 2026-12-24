# Zero clutter: pruning temporary versions

The release list shows only what someone may still install. Every obsolete temporary version is
deleted, the GitHub release **and** its tag together. Stable releases are never deleted.

## What goes

- **Alphas of a resolved issue**: all of an issue's alphas once its fix is merged and shipped in a
  stable release, or the fix is abandoned or its pull request closed without merging.
- **Superseded alphas**: an older alpha once a marked comment announced a newer one for the same
  issue, unless the reporter said after that they are still testing the older one.
- **Betas**: every beta, once a stable release of its version or a later one is out. No new betas
  are made ([releases](releases.md)). Betas built from pull request heads, from before alphas
  existed, count as alphas.
- **A build its reporter still runs after a stable that sorts above it came out** (semver:
  `1.2.0-beta.3` and `1.2.0-alpha.60.1` both sort below `1.2.0`; a reporter comment posted after
  that stable's release says they still run it) is replaced, then deleted:
  - its fix is in that stable (the ledger's merge commit is an ancestor of the stable's tag): delete
    it, then nudge the issue (`oss_issue.ts nudge N --why "build removed"`) only when no marked
    comment posted after the reporter's latest comment saying they still run it names that stable;
    the run may answer `nothing`;
  - its fix's pull request is still open: nudge the issue workflow with the reporter's evidence.
    Only its reviewed handoff can direct a fresh alpha ([alphas](alphas.md)). Keep the old build
    until the replacement is announced and the old one qualifies as superseded.
  - its fix was dropped or its pull request closed: as [alphas](alphas.md) says for an abandoned
    fix (`--why "fix dropped"`), then delete it.
- **Pre-release tags without a release** (for example from a failed run).
- **A build an open thread was last offered**, when our latest reply there links it: that thread
  gets the replacement build or one short notice that it was removed (FAQ link, "reply for a fresh
  build"). This applies to issues and pull requests alike, and is the same for every run:
  `oss_issue.ts nudge N --why "dead-build-link"`. The audit's `dead-build-link` finding keeps the
  thread listed until a newer reply replaces the link.

## What stays

- Every stable release and tag, and the release marked Latest.
- The newest alpha of each open fix still waiting for its reporter.
- An alpha no marked agent comment names yet: nudge its issue (`oss_issue.ts nudge N`) so the
  workflow announces it first, and its number stays on record.
- Numbers are never reused, whatever was deleted ([alphas](alphas.md)).

## How

- Use the project's prune tool when it has one, `{config.prune}`: run its dry run, read every line
  against these rules, then let it delete. Without one, delete by hand:
  `gh release delete <tag> -R {config.repo} --yes --cleanup-tag`, or for a tag without a release
  `gh api -X DELETE repos/{config.repo}/git/refs/tags/<tag>`.
- **Delete nothing when GitHub can't answer**: a failed lookup keeps everything.
- **A temporary alpha branch has no pull request**, and GitHub links a fork's commit to its pull
  request only after the merge. A tool that keeps a tag with "no pull request found" has not
  decided: look the pull request up by the alpha's `<issue>` or its `Refs #N`. Nor may an
  older alpha's merged pull request delete a newer one whose pull request is still open.
- A deletion cannot be undone, so an agent reads the list first. Never touch a stable tag.
- **On npm, agents cannot clean up**: they only have trusted publishing (`npm publish` from the
  publish workflow). An npm pre-release version, deprecation or dist-tag other than `latest` is
  escalated with the exact commands ([npm](../channels/npm.md), [escalation](escalation.md)).

## When

- Right after each stable release, by the thread that ships it (a release workflow may do part of
  it: check its log).
- When an issue's fix is released, dropped or its pull request closed, by the thread that does it.
- In the daily sweep, as a backstop, which reports exactly which tags it deleted.

## Other clutter

- Duplicate agent comments with no reply between them are merged ([comms](comms.md)).
- A leftover `alpha/*` branch whose alpha is published, or failed, is deleted once its
  checks have finished ([alphas](alphas.md)).
- Idle threads settle and finished ones' clean worktrees are removed
  ([chief-of-staff](chief-of-staff.md)).
