# Project memory

Facts and past decisions that the code, the project's `AGENTS.md` and this playbook do not show live
in `.agent/knowledge/` (one fact per file) and `.agent/decisions/` (one decision per file,
`YYYY-MM-DD-<slug>.md`, dated when it was made, with its reason). `iglo.memory` indexes them into
`.agent/memory-vectors/`, which is committed; `.agent/memory-index/` is a local cache and stays
ignored. Rules live in this playbook and the project's `AGENTS.md`; memory holds facts and the why.

- **Search before guessing.** Before guessing a project fact (why a setting, version floor, name or
  scope call is the way it is, what a user was told before), re-deciding something, or asking the
  maintainer, search memory (`memory_search`, or `iglo.memory search "<question>"`, with
  `--path .agent/decisions` for decisions only), then open the cited file and check it against the
  code: results can be stale, and the code and standing docs win over a note.
- **Record what is durable, in the same pull request.** A thread that learns something a later
  thread will need (a decision and its reason, a council outcome, a declined request or scope call,
  a lesson from a bug or a failed approach, a support answer that will come back, an upstream,
  device or toolchain quirk) adds or updates a note, citing the public issue, pull request or commit
  it comes from. One fact per file; update a wrong note instead of adding a contradicting one. A
  pending question is a knowledge note marked pending; once decided, record the decision and update
  the note.
- **Re-index after editing.** Run `iglo.memory prepare` and commit `.agent/memory-vectors/` with the
  notes. When notes were removed, also run `iglo.memory gc`. A notes-only change goes straight to the
  default branch with `[skip ci]`, no pull request ([engineering](engineering.md#changes)).
- **The daily sweep fills gaps**: a merged decision, scope call or quirk with no note gets one, in one
  direct notes commit ([sweep](../programs/sweep.md)).
- **The maintenance round prunes**: notes the code, a release or a later decision made wrong are
  corrected or deleted ([maintenance](../programs/maintenance.md)).
- **The notes are public and leave the machine**: the repository is public and `iglo.memory prepare`
  sends note text to an embedding provider. No secrets, tokens, private data about the maintainer
  or users, machine names, hostnames, IPs or local paths. Links to public issues and pull requests
  are fine.
- **Every brief carries this step**: search memory first; record durable learnings with
  `iglo.memory prepare` and the committed vectors.
