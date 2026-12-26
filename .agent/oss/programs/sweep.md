# Program: daily sweep

Run by `Chief of staff (daily sweep)`. You check everything, act through threads, report and
settle.

## 0. Set up

1. `git fetch --no-tags origin`. Read the default branch on origin (`git show
   origin/<branch>:<path>`, or a fresh worktree), never a stale working tree:
   `.agent/oss.json`, the project's `AGENTS.md`, `{config.docs.triage}`, and linked topics.
2. `bun .agent/oss/bin/oss_check.ts --upstream` (same revision). Anything it reports (local edit,
   behind upstream, config or `AGENTS.md` errors) is drift in the report
   ([rule-changes](../topics/rule-changes.md)), as is an unreadable
   [maintainer.json](../topics/escalation.md#where-it-goes). Never fix `.agent/oss/` by hand.
3. Read this project's threads as
   [chief-of-staff](../topics/chief-of-staff.md#rules-for-every-thread) says, so nothing runs twice.

## 1. Check

- **CI.** The default branch (`gh run list -R {config.repo} --branch <branch> --limit 6`) and the
  release runs. A red check is never harmless: re-run it or have it fixed. Red runs on pull request
  branches since the last sweep (`gh run list --status failure --limit 20`) go back to the thread
  that pushed them: each one is a missed local check ([engineering](../topics/engineering.md)).
- **Threads.** Failed threads are revived, long-running ones read and steered, idle ones settled.
- **Issue workflow runs** (`iglo.code workflow list --tag {config.repo} --json`): a paused or failed
  `oss-issue` run is resumed once fixed (unless held) (`iglo.code workflow show <run>`), or cancelled
  and nudged again (`oss_issue.ts nudge N`), so no outside comment is dropped. Leave queued
  (`waiting`) runs in line. Runs that ended with
  nothing posted because the critic rejected every draft, or with a gate refusal, are listed in the
  report with their reasons.
- **Open pull requests** (`gh pr list -R {config.repo} --state open`, Dependabot included): close
  leftover `oss-autopilot/sync-*` PRs unreviewed; others are merged, being fixed, awaiting alpha
  confirmation, a path call or a live `oss-sieve`/`oss-batch` run, or have a live owner. Give any
  other an owner (`oss_issue.ts batch` for unbatched waiting PRs) or close with a reason: never
  report it "unchanged" twice. Apply
  [CodeRabbit](../topics/coderabbit.md) to each ready head. Review and merge ownerless work now ([need
  for any feature](../topics/autonomy.md#is-a-feature-needed) verified, checks green, council record for
  an API change, `oss_check.ts --pr N` passing, its [reported-fix path](../topics/reported-fixes.md) met).
  Route tester requests for a fresh alpha through the issue workflow for reviewed handoff.
- **Unreleased changes.** Merged commits on the default branch since the latest stable tag
  (`git log <tag>..origin/<branch>`): any user-facing one with no release and nothing in progress to
  join gets released now ([releases](../topics/releases.md)), and any confirmed fix waiting for its
  merge or release too.
- **Fixes waiting for a user.** Open issues labelled `awaiting-confirmation`, every open alpha
  (alpha path or fast-path/npm release), and every ledger (not `own`) whose original is not yet
  `reporter-confirmed`. For each: issue, path, version, days since the comment that
  asked, reminder posted (date) or not. 7+ days and no reminder: `oss_issue.ts nudge N --why
  "reminder due"` ([comms](../topics/comms.md)). 7+ days after the reminder: an alpha's is a blocker
  for the maintainer, once ([escalation](../topics/escalation.md)).
- **Unprocessed reports.** Nudge the issue workflow for unattended confirmations, data or
  failures. Use its reviewed handoff before directing a build.
- **Incomplete research.** For `flag:research-incomplete` check the named run and later work.
  For an outstanding gap, assign an investigator to perform the missing check and nudge with
  results or a verified blocker. Track the owner until then. Never repeat an assignment or
  send routine nudges (including `unanswered` below) for that unchanged gap. Escalate a stalled
  recovery to `Chief of staff`.
- **Ledger audit.** `bun .agent/oss/bin/oss_issue.ts audit`: every finding goes into the report and
  gets acted on ([issue-ledger](../topics/issue-ledger.md)): an issue closed or final-commented
  without a `reporter-confirmed` original (or `own-done`) gets a nudge (`--why "closed without
  confirmation"`; the run reopens it with an honest reply); `unanswered`, `split-due`,
  `stale-promise`, `dead-build-link` and `unannounced-prerelease` get a nudge with that word as
  `--why` (the run replies, splits, corrects the promise or announces the alpha);
  `stale-prerelease` is checked against [pruning](../topics/pruning.md), then pruned, keeping only a
  superseded alpha its reporter still tests; `paused-run` is resumed (`iglo.code workflow resume
  <run>`) or cancelled and nudged; `unbatched-pr`: run `oss_issue.ts batch`; `merged-without-thanks`,
  `own-not-closed`: as they say; `holds-unreadable`: no resume or nudge till fixed; `flag:final-refused`
  or `flag:own-done-refused`: fix the cause, then nudge `--why "final due"` or `"own issue done"`;
  `nothing` answers `unanswered`; ledgers match the thread ([records](../topics/ledger-records.md));
  missing ones are created. For `flag:credential-warning`, nudge at once if outstanding; check delivery.
- **Closing check.** Issues closed on or after 2026-12-13 against [closing](../topics/closing.md)
  (`gh issue list -R {config.repo} --state closed --search "closed:>=2026-12-13"`), and closed issues
  whose reporter says it still fails: a nudge reopens them.
  Confirmed issues missing their [final](../topics/final-comment.md) (`confirmed-no-final`) get a
  nudge `--why "final due"`, never a reporter reminder.
- **Open issues and recent comments** with no answer or owner go through the issue workflow. Apply
  the recovery rule above first. Record [our own issues](../topics/closing.md#our-own-issues)
  (`own`).
- **FAQ.** `bun .agent/oss/bin/oss_faq.ts --check`; a stale `docs/FAQ.md` is regenerated in one
  direct commit with `[skip ci]` ([engineering](../topics/engineering.md#changes)). A question
  replies keep answering by hand is a FAQ gap: add it to `.agent/oss.json` (`faq.extra`, through a
  pull request) or report it upstream ([rule-changes](../topics/rule-changes.md)).
- **Pruning** ([pruning](../topics/pruning.md)): `{config.prune}` dry run, read it, then delete.
  On npm, also the pre-release check in [npm](../channels/npm.md). Report exactly which tags were
  deleted.
- **Memory coverage.** Pull requests merged and issues closed in the last 24 hours: a decision, scope
  call (a declined request too) or quirk with no note gets one, through one direct notes commit
  with `[skip ci]` from a worktree thread ([memory](../topics/memory.md),
  [engineering](../topics/engineering.md#changes)).
- **Security** ([security](../topics/security.md)) and **the upstream watch**
  ([dependencies](../topics/dependencies.md)).
- **Maintenance rounds**, only when `{config.maintenance}` is `daily`:
  [maintenance](maintenance.md).

## 2. Act

Under [autonomy](../topics/autonomy.md); every hands-on task goes to its own top-level worktree
thread (`thread_launch`, worktree from the default branch on origin, `startFromOrigin: true`), never
a `delegate_task` child, briefed as [chief-of-staff](../topics/chief-of-staff.md) says. Fix red CI;
merge what is ready; release what is due; launch builds for upstream breaks and alerts.
Route incoming requests through the issue workflow. Nudge due reminders, final
comments and wrongly closed issues. Prune obsolete versions and settle idle threads. The sweep itself never
posts on an issue. Escalate only what [escalation](../topics/escalation.md) lists.

## 3. Report and settle

One message to `Chief of staff`, only when you acted, are blocked, need a decision or have a blocker
for the maintainer: what you merged, released (versions), launched, pruned (tags), reopened
or escalated; the fixes waiting for a user with their age; drift; the default branch's CI. When
everything is quiet, send nothing (maintenance reports). Settle this thread (`thread_organize`, `action: "settle"`).
