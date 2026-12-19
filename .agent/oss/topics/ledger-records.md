# Ledger records that post nothing

The issue ledger ([issue-ledger](issue-ledger.md)) also takes three records that write nothing to
GitHub. Their evidence goes into the public ledger: links and facts, nothing private.

- **A dealt-with flag.** `oss_issue.ts resolve N --as WHO --kind K --evidence ...` marks the open
  flags of that kind raised so far resolved (a correction posted, a later run's research), so the
  audit and the sweep's recovery stop listing them. A later flag of that kind stays open. Refused
  gates, critic rejections, research and acceptance gaps, restart loops and closes without a reason
  can be resolved (`acceptance-not-restated` only where no restatement can apply: a closed ledger,
  whose check stays as its final comment quoted it, a check restated already, or nothing moved); a
  credential warning ends only by its delivery, and a post outside the gate or a failed after-post
  step is the maintainer's to clear.
- **A check narrowed by a split.** `acceptance N --as WHO --text ... --reason ...` restates the
  acceptance check once, without the problems moved to their own issues, for a split that did not
  restate it. It needs a moved item and an open ledger, and keeps the first check as the original.
  Flag `acceptance-not-restated` when the check still holds a moved problem: `final` is refused
  until the restatement resolves it. A confirmed original is restated only for such a flag (the
  confirmation critic sees both checks). The same text answers a wrong flag (the check holds no
  moved problem) and also ends any further restatement. Any other change to an agreed check is the
  reporter's to agree first.
- **A close made outside the gate that needs no comment.** `record-close N --as WHO --evidence ...`
  records a pull request closed unmerged, or an issue closed as not planned or a duplicate, by a
  person (not an agent account), from outside a workflow run. A close as completed still needs the
  reporter's confirmation and `final`; an open issue is closed with `close`. A recorded close
  never counts as the gate's own: a run cannot reopen the maintainer's or reporter's close, and a
  later close shows in the audit as `closed-again`.
