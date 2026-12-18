# Program: daily sweep

Run by `Chief of staff (daily sweep)`. You check everything, act through threads, report once, and
settle.

## 0. Set up

1. `git fetch --no-tags origin`. Read from the default branch on origin (`git show
   origin/<branch>:<path>`, or a fresh worktree), never from a possibly stale working tree:
   `.agent/oss.json`, the project's `AGENTS.md`, `{config.docs.triage}`, and the playbook topics this
   program links to.
2. `bun .agent/oss/bin/oss_check.ts --upstream` (from that same revision). Any problem it reports
   (local edit, behind upstream, config or `AGENTS.md` errors) goes into the report as drift
   ([rule-changes](../topics/rule-changes.md)). Never fix `.agent/oss/` by hand.
3. Read the unsettled threads in this project (`thread_list`, `settled: false`) and their latest
   messages, so you don't duplicate running work.

## 1. Check

- **CI.** The default branch (`gh run list -R {config.repo} --branch <branch> --limit 6`) and the
  release runs. A red check is never harmless: re-run it or have it fixed. Red runs on pull request
  branches since the last sweep (`gh run list --status failure --limit 20`) go back to the thread
  that pushed them: each one is a missed local check ([engineering](../topics/engineering.md)).
- **Threads.** Failed threads are revived; finished ones are settled; long-running ones are read and
  steered.
- **Issue workflow runs** (`iglo.code workflow list --tag {config.repo} --json`): a paused or failed
  `oss-issue` run is resumed (unless held) once its cause is fixed (`iglo.code workflow show <run>`), or cancelled
  and nudged again (`oss_issue.ts nudge N`), so no outside comment is dropped. Runs that ended with
  nothing posted because the critic rejected every draft, or with a gate refusal, are listed in the
  report with their reasons (the audit below shows them too).
- **Open pull requests** (`gh pr list -R {config.repo} --state open`, Dependabot included): each is
  merged, being fixed, waiting on its alpha's confirmation, waiting on a path decision, or has a
  running owner. Apply [CodeRabbit review](../topics/coderabbit.md) to each ready head. Review and merge ready work now ([need for any feature](../topics/autonomy.md#is-a-feature-needed)
  verified, checks finished green, council record for
  an API change, `oss_check.ts --pr N` passing, its reported-fix path met: [reported-fixes](../topics/reported-fixes.md)).
  Route tester requests for a fresh alpha through the issue workflow for reviewed handoff.
- **Unreleased changes.** Merged commits on the default branch since the latest stable tag
  (`git log <tag>..origin/<branch>`): any user-facing one with no release and nothing in progress to
  join gets released now ([releases](../topics/releases.md)), and any confirmed fix waiting for its
  merge or release too.
- **Fixes waiting for a user.** Open issues labelled `awaiting-confirmation`, every open alpha
  (alpha path or fast-path/npm release), and every ledger whose original problem is not yet
  `reporter-confirmed`. For each: issue, path, version, days since the comment that
  asked, reminder posted (date) or not. 7+ days and no reminder: `oss_issue.ts nudge N --why
  "reminder due"` ([comms](../topics/comms.md)). 7+ days after the reminder: report it for the maintainer
  once ([escalation](../topics/escalation.md)). For npm, also `needs-repro` issues the same way.
- **Unprocessed reports.** Nudge the issue workflow for unattended confirmations, data or
  failures. Use its reviewed handoff before directing a build.
- **Issues for the maintainer.** Open `wontfix` issues and issues nothing can move further, listed
  once each as [escalation](../topics/escalation.md) says.
- **Incomplete research.** For `flag:research-incomplete` check the named run and later work.
  For an outstanding gap, assign an investigator to perform the missing check and nudge with
  results or a verified blocker. Track the owner until then. Never repeat an assignment or
  send routine nudges (including `unanswered` below) for that unchanged gap. Escalate a stalled
  recovery to `Chief of staff`.
- **Ledger audit.** `bun .agent/oss/bin/oss_issue.ts audit`: every finding goes into the report
  and gets acted on ([issue-ledger](../topics/issue-ledger.md)): an issue closed or final-commented
  without a `reporter-confirmed` original gets a nudge (`--why "closed without confirmation"`; the
  run reopens it with an honest reply); `unanswered`, `split-due`, `stale-promise`, `dead-build-link` and `unannounced-prerelease` get a nudge
  with that word as `--why` (the run replies, splits, corrects the promise or announces the alpha, in one line);
  `stale-prerelease` is checked against [pruning](../topics/pruning.md), then pruned, keeping only a superseded
  alpha its reporter said they are still testing; `paused-run` is resumed
  (`iglo.code workflow resume <run>`) or cancelled and nudged;
  `holds-unreadable`: no resume or nudge till fixed; `flag:final-refused` gets its cause fixed (a missing merge commit is
  recorded, a missed split done), then a nudge `--why "final due"`; `nothing` is a fine answer to an `unanswered` nudge; ledgers are brought in line with the thread; missing ones are
  created.
  For `flag:credential-warning`, nudge immediately if still outstanding and check delivery.
- **Closing check.** Issues closed on or after 2026-12-13 against [closing](../topics/closing.md)
  (`gh issue list -R {config.repo} --state closed --search "closed:>=2026-12-13"`), and closed issues
  whose reporter says it still fails: nudge them, and the run reopens them as that topic says.
  Confirmed-and-shipped issues still missing their [final comment](../topics/final-comment.md) get a
  nudge (`--why "confirmed and released: final comment due"`).
- **Open issues and recent comments** with no answer or owner go through the issue workflow.
  Apply the recovery rule above first.
- **Dependabot pull requests**, as [external-prs](../topics/external-prs.md) says (the issue
  workflow skips bots).
- **FAQ.** `bun .agent/oss/bin/oss_faq.ts --check`; a stale `docs/FAQ.md` is regenerated in a
  small pull request. A question replies keep answering by hand is a FAQ gap: add it to
  `.agent/oss.json` (`faq.extra`) or report it upstream ([rule-changes](../topics/rule-changes.md)).
- **Pruning** ([pruning](../topics/pruning.md)): `{config.prune}` dry run, read it, then delete.
  On npm, also the pre-release check in [npm](../channels/npm.md). Report exactly which tags were
  deleted.
- **Memory coverage.** Pull requests merged and issues closed in the last 24 hours: a decision, scope
  call (a declined request too) or quirk with no note gets one, through one small docs pull request
  from a worktree thread ([memory](../topics/memory.md)).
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
comments and wrongly closed issues. Prune obsolete versions and settle finished threads. The sweep itself never
posts on an issue. Escalate only what [escalation](../topics/escalation.md) lists.

## 3. Report and settle

One message to `Chief of staff`, only when you acted, are blocked, need a decision or have something
listed for the maintainer: what you merged, released (versions), launched, pruned (tags), reopened
or escalated; the fixes waiting for a user with their age; drift; the default branch's CI. When
everything is quiet, report "All clear — nothing needs attention." (with the waiting list, if any),
reply with the same line, and settle this thread (`thread_organize`, `action: "settle"`).
