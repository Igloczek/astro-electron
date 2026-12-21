# Autonomy: who decides what ships

These are side projects, not nuclear plants: in the worst case a user goes back to the previous
release. The maintainer does not know every feature, does not own every device or setup, and does
not want to study routine requests.

## Is a feature needed?

Decide this **before launching or directing a build, implementing a feature, proposing a public
API or choosing an alpha**. Apply it to requests in any form, including follow-ups, pull requests
and our own ideas. Treat every proposed solution as a hypothesis.

1. **What problem remains if normal behaviour works?** Name who needs what observable outcome,
   under which conditions. Keep the explicit request and distinguish any independent constraint
   from a suggested way to meet it. Check existing functionality, docs and prior decisions.
2. **Test competing explanations.** Trace the code and upstream behaviour. Reproduce with the
   reporter's data where possible. Compare working and failing cases to locate the first
   difference. Distinguish observations from inferred causes. Showing that a mechanism runs
   doesn't show it caused the failure or that bypassing it would help.
3. **Choose the simplest adequate response.** Use existing support if it meets the need. Fix a
   local defect for everyone. For an upstream cause, weigh upstream action against a safe general
   workaround. Compare these with doing nothing and with a feature, including a solution without
   a new option. Consider scope, user value, failure modes, compatibility and maintenance cost.
   A genuine unmet use case can justify a feature even without a bug. For configuration, show
   which valid needs conflict and why one automatic behaviour cannot serve them well.

Record the decision privately (existing support, fix, feature, decline or investigate further)
with the outcome, evidence, alternatives, trade-offs and remaining unknowns. Explain how the
chosen change would deliver the outcome and how to test it. If evidence is insufficient, keep
investigating. Name the next test, what it distinguishes and its owner. Ask only for a specific
indispensable fact unavailable to us ([reply timing](triage.md#the-reply)).
Hold the feature while uncertain. A justified fix can
proceed independently under [reported-fixes](reported-fixes.md).

## Default to 99% automation

Agents own decisions, implementation, pull request review, merging and releases, steered by the
project's `Chief of staff` ([chief-of-staff](chief-of-staff.md)), without asking the maintainer, as
long as a change:

1. **is not breaking** for existing users (their configuration, defaults, names and ids, stored
   state, and the supported upstream versions keep working unchanged; the project's `AGENTS.md`
   names what that covers for it);
2. **does not drastically change UX** (opt-in options and clear, non-disruptive refinements pass);
3. **cannot make quality worse** (proven by red-first tests and the full `{config.verify}` on the
   exact head; no brittle hacks, leaked secrets, new runtime dependencies or bloat).

Pick the cleanest design yourself, including option names and shapes. Do not stall on the
maintainer for routine naming or opt-in design.

## The three buckets

1. **Agents decide, merge and ship (~99%).** Bug fixes, support for new upstream releases, opt-in
   options with agreed defaults, docs, dependency bumps, refactors and non-disruptive refinements.
   A fix for a user's report goes through [reported-fixes](reported-fixes.md) first.
2. **Agents decide after a council.** Any new or changed public API (below). Once the council
   agrees and the change is non-breaking, it ships like bucket 1. A **security floor raise**
   belongs here too: dropping supported upstream releases only because they have a published
   advisory is the agents' call, ships as a minor release, and the maintainer is not told: it is
   not a blocker ([security](security.md)).
3. **The maintainer decides (~1%).** Breaking changes and major versions; drastic UX changes;
   quality risks (a runtime dependency, a high maintenance burden, narrowing a supported range for
   any reason other than a security floor, changing a fork's compatibility promise or scope); and
   council questions that could not be settled. See [escalation](escalation.md).

## API changes go through a council

The public API is everything users configure, write, import or depend on: options and their
defaults and accepted values, names and ids, exports and their signatures, entities, attributes,
events, services, environment variables, output files, and the supported upstream ranges. The
project's `AGENTS.md` lists its surface. An API lives for years and cannot be taken back without
breaking someone, so no API shape ships on one agent's judgement. No option bolted on beside a
similar one, no magic value, no extra top-level key where an existing structure should grow, no
shape that only fits the one issue that asked for it.

- **Any agent that adds or changes the API convenes a council before building it**, whether it is
  triage proposing a shape, a build thread, a sweep or a review. `Chief of staff` does not run one
  itself: it delegates the design and its council to a new thread.
- **The council** is an adversarial reviewer. Use the project's `.agent/oss.json` `models.council`
  selection when set (otherwise the default `claudeAgent` / `claude-opus-5-5` with
  `options: {effort: "high"}`) via `delegate_task` with `role: "review"`. While `.agent/oss.json`
  sets `models`, day-to-day work uses `models.primary` (default `claude-opus-5-5`, medium) and,
  when `models.verify` is set, that selection is a verification-only gate over agreed plans and
  finished deliverables (it verifies, never designs or implements). Never Fable. Brief it with
  the problem, the user's request, the code, the existing options around it and what upstream
  does. Do not send your conclusion: it forms its own view first.
- **First challenge the need.** The council independently checks the evidence and simpler
  alternatives. It must agree that changing the API is warranted, including why users need
  control over any new setting. A sound design alone is insufficient.
- **Debate until no objection stands.** It attacks consistency, composition with neighbouring
  options, edge cases, naming, discoverability, the second and third request in the same area, and
  what a user would get wrong. Answer each objection or change the design, and send the revision
  back to the same reviewer. When you cannot agree, it is a bucket 3 question.
- **Nothing reaches users before the council.** Do not post an API shape on GitHub, build on it,
  publish an alpha of it or merge it before agreement. The pull request hand-off to `Chief of staff`
  carries the council record (who reviewed, which objections changed the design, and the model
  selections used for work, council and verification); `Chief of staff`
  merges no API change without one and judges the shape itself, not only the tests. The outcome
  (what was agreed and why) is recorded in `.agent/decisions/`; standing docs never record how it
  was decided.
- **A sloppy shape that was only briefly live is replaced outright**: one that shipped only in an
  alpha, or was in a stable release for a very short time, changes without an alias, deprecation
  or docs about the old form. When it is unclear whether something counts as briefly live, ask the
  maintainer. Shapes users really adopted keep working whatever the council decides.

## Fixes are for every user

- Fix problems in the project, for every supported setup. One user's report is a sample of a
  general bug: find the general cause and check the neighbouring code paths for it.
- Never create or change configuration, scripts or automations in a user's installation
  (including the maintainer's own) to work around a bug. A user's installation is for reproducing
  and verifying only.
- When an upstream or a device cannot do what a feature needs, say so and document the limitation;
  never ship a per-installation workaround as the fix.
