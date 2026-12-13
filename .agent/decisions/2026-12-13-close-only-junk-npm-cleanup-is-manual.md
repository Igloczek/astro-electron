# 2026-12-13: Agents close only junk; npm cleanup is manual

Decision (maintainer, 2026-12-13), amending [the hotfix fast path](2026-12-13-hotfix-fast-path-when-verified.md) and [no prerelease builds, reproduce first](2026-12-13-no-prerelease-builds-repro-first.md):

- **No timed closing.** Agents never close an issue on a timer or for lack of a reply. After the one reminder (about 7 days after the request or the "Fixed in X.Y.Z" comment), a `needs-repro` issue stays open with `needs-repro`, and a shipped fix nobody has confirmed stays open with `awaiting-confirmation`. The daily sweep lists them; silence is still not escalated.
- **What agents close.** An issue closes when the reporter (or another affected user) confirms our fix, answer or workaround solved it (a bug fix on the stable release that ships it), or when it makes no sense: spam, off-topic, not about this project, or a duplicate. Every other close, including out-of-scope requests, is the maintainer's decision. An out-of-scope request is answered, labelled `wontfix` and stays open.
- **No closing keywords.** Pull requests and commits link issues with `Refs #N`, never `Fixes`, `Closes` or `Resolves #N`, which GitHub turns into a close on merge. A reviewer rewrites any closing keyword in a pull request body or squash commit message before merging.
- **npm cleanup is the maintainer's.** Agents only have npm trusted publishing (`npm publish` from `publish.yml`), so they can't run `npm unpublish`, `npm deprecate` or `npm dist-tag rm`. The daily sweep still checks npm versions and dist-tags; a prerelease version or a dist-tag other than `latest` is escalated through the `Chief of staff` thread and the maintainer removes it by hand. Agents may still delete GitHub pre-releases and their tags. Stable versions are never deleted.
- **Not retroactive.** Issues closed before this rule stay closed; agents don't reopen or re-audit them, and reopen one only when its reporter replies that it still fails. Checks for wrongly closed issues look only at closures from 2026-12-13 on.

Why: an issue closed on a timer looks resolved when it may not be, and the earlier npm cleanup steps named commands agents have no credentials for.

Since the [playbook adoption](2026-12-13-adopt-oss-autopilot-playbook.md) the rules live in the shared playbook ([closing](../oss/topics/closing.md), [pruning](../oss/topics/pruning.md), [npm channel](../oss/channels/npm.md)).

Superseded in part the same day: for a bug fix the star request is no longer a reply at confirmation time but part of the release comment ("the release with your fix is live", release page link, install command), and the confirmation closes the issue with no further comment, and every merged change users get ships right after merge instead of in a Wednesday weekly release ([release at once, star ask last](2026-12-13-release-at-once-star-ask-last.md)).
