# The maintainer's standing rules

Set by the maintainer (2026-12-11 to 2026-12-13). Every other file in this playbook applies them;
none may loosen them. This file is pinned by oss-autopilot's lint (`scripts/lint.py`, `PINNED`):
an agent, a retro or a council never changes it. Only the maintainer does, and the pin changes with
it in the same pull request.

1. **Star request.** Only after the reporter confirms the fix works. Check whether they starred the
   repository; if not, one polite ask, once, never a condition for help. It is the last comment,
   together with "the release with your fix is live", a direct link to the exact GitHub release,
   how to update, and the repository link for the star (only if not starred). Then close the issue.
2. **Alphas.** A fix for a specific issue or pull request ships as an alpha from the unmerged branch,
   versioned with the issue number (`1.2.0-alpha.60.1`; later builds bump only the last number).
   The pull request is not merged until the reporter confirms. Exception (2026-12-29): a pure
   software or logic fix whose reported failure we completely reproduce ourselves with a red-first
   test merges once reviewed and green and ships in a normal release, without an alpha.
   Alphas exist only for the Home Assistant projects (users install them with ⋮ → "Install another
   version", which lists the last 30 GitHub releases) and spoolman (the `.py` asset). The npm
   projects have no alphas: a red-first reproduction test, or ask the reporter for a minimal
   reproduction.
3. **No unverified claims.** Without a concrete test or the reporter's confirmation, never say
   "fixed": say "this should fix it, please test", and keep the issue open.
4. **Hotfix.** Release at once only when the bug is testable by us. If it needs a device or setup we
   don't have, only an alpha, and wait.
5. **Releases.** No weekly cadence. A stable release ships right after the fix is confirmed (the
   reporter confirmed the alpha, or our red-first reproduction test passes for a fix we can prove
   ourselves). The only reason to wait: work on another issue already in progress that can ship in
   the same release. No beta releases from main; main is only stable.
6. **Zero clutter.** Delete every obsolete temporary version (alphas resolved or superseded, betas)
   with its tag; stables are never deleted. npm unpublish, deprecate and dist-tag removal need the
   maintainer (agents only have trusted publishing): escalate.
7. **Closing.** Never close issues except nonsense (spam, off-topic, duplicate). No auto-close for a
   missing reproduction, silence or no confirmation. Use `Refs #N`, never closing keywords. Issues
   close on the reporter's confirmation or by the maintainer; an issue agents opened themselves,
   which no person reported, is theirs to close once it is done (2026-12-24). Issues closed before
   2026-12-13 stay as they are.

Also standing (2026-12-13): one issue is one problem; "done", "fixed", "live" and the final comment
are gated by the issue ledger ([issue-ledger](issue-ledger.md)); only the issue workflow posts,
plus the sieve's one first comment on a pull request; replies are short, never repeat, and link the FAQ
([comms](comms.md)).
