# 2026-12-11: Ask for a star once, after a confirmed fix

Decision (maintainer, 2026-12-11): when we have solved someone's problem (a bug fix, an answered question or a working workaround) and they confirm it works, the reply thanks them and, if they have not starred the repository, asks them once to star it if the project helped. If they already starred it, the reply only thanks them.

Guardrails:

- At most once per person per repository. Each ask carries a hidden `<!-- star-ask: <login> -->` marker, so earlier asks are found by searching the repository's issue, pull request and discussion comments for it.
- Only after the person confirms that our fix, answer or workaround solved it, in reply to their first confirmation. A self-solved problem or a partial confirmation does not count. A bug fix counts once confirmed on the released version that ships it, never in the fix pull request or the "Fixed in X.Y.Z" comment.
- One comment per person, starting with `@login`; the marker check runs again right before posting.
- Not for the maintainer, bots, or a confirmation made on someone else's behalf.
- Help never depends on a star; no pushing and no follow-ups.

Why: the project is free, and stars are the most visible public sign of its quality and of its support.

The rule lives in `AGENTS.md` ("Communication on GitHub"); the procedure and exact commands in `.github/triage.md` ("Confirmed fixes and the star request").
