# 2026-12-13: Agents close only junk; npm cleanup is manual

Decision (maintainer, 2026-12-13):

- **No timed closing.** Agents never close an issue on a timer or for lack of a reply. After the one reminder, a `needs-repro` issue stays open with `needs-repro`, and a shipped fix nobody has confirmed stays open with `awaiting-confirmation`.
- **What agents close.** An issue closes when the reporter (or another affected user) confirms our fix, answer or workaround solved it, or when it makes no sense: spam, off-topic, not about this project, or a duplicate. Every other close, including out-of-scope requests, is the maintainer's decision. An out-of-scope request is answered, labelled `wontfix` and stays open.
- **No closing keywords.** Pull requests and commits link issues with `Refs #N`, never `Fixes`, `Closes` or `Resolves #N`.
- **npm cleanup is the maintainer's.** Agents only have npm trusted publishing (`npm publish` from `publish.yml`), so they can't run `npm unpublish`, `npm deprecate` or `npm dist-tag rm`. A prerelease version or a dist-tag other than `latest` on npm is escalated through `Chief of staff` and the maintainer removes it by hand. Agents may delete GitHub pre-releases and their tags. Stable versions are never deleted.
- **Not retroactive.** Issues closed before 2026-12-13 stay closed.

Why: an issue closed on a timer looks resolved when it may not be, and the earlier npm cleanup steps named commands agents have no credentials for (see `trap-npm-trusted-publishing.md`).

Since the [playbook adoption](2026-12-13-adopt-oss-autopilot-playbook.md) the rules live in the shared playbook ([closing](../oss/topics/closing.md), [pruning](../oss/topics/pruning.md), [npm channel](../oss/channels/npm.md)); this note keeps the decision and its reason.
