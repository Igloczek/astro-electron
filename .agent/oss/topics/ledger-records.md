# Ledger records that post nothing

The issue ledger ([issue-ledger](issue-ledger.md)) also takes these records that write nothing to
GitHub. Their evidence goes into the public ledger: links and facts, nothing private.

- **A dealt-with flag.** `oss_issue.ts resolve N --as WHO --kind K --evidence ...` marks the open
  flags of that kind raised so far resolved (a correction posted, a later run's research), so the
  audit and the sweep's recovery stop listing them. A later flag of that kind stays open. Refused
  gates, critic rejections, research and acceptance gaps (`acceptance-gap`), restart loops and
  closes without a reason can be resolved, and so can `resolution-mismatch`
  (`acceptance-not-restated` only where no restatement can apply: a closed ledger, whose check stays
  as its final comment quoted it, a check restated already, or nothing moved); a credential warning
  ends only by its delivery, and a post outside the gate or a failed after-post step is the
  maintainer's to clear.
- **A check narrowed by a split.** `acceptance N --as WHO --text ... --reason ...` restates the
  acceptance check once, without the problems moved to their own issues, for a split that did not
  restate it. It needs a moved item and an open ledger, and keeps the first check as the original.
  Flag `acceptance-not-restated` when the check still holds a moved problem: `final` is refused
  until the restatement resolves it. A confirmed original is restated only for such a flag (the
  confirmation critic sees both checks). The same text answers a wrong flag (the check holds no
  moved problem) and also ends any further restatement.
- **A check we worded wrongly.** `acceptance N --as WHO --text ... --reason ... --our-wording`
  corrects it: the check says something the thread never did, and the reporter never saw or agreed
  to it. The reason names what the thread says. Don't ask the reporter about it, and don't hold
  proof open for it. It is no way to fit the check to the fix: whoever reviews the confirmation sees
  every version. It can be used again, for example when a council finds the check prescribed a
  solution the thread never asked for: go back to the outcome. A changed fix alone is no reason.
  Refused when the check already stands in the thread (reviews included), the original is confirmed
  or the ledger is closed; don't use it either when the reporter got or gave the same check in other
  words. A test recorded as passing is checked again against the new text. Any other change to an
  agreed check is the reporter's to agree first.
- **A resolution recorded wrongly.** `resolution N --as WHO --to fix|answer --evidence ...` corrects
  it before the final, and resolves open `resolution-mismatch` flags. A fix becomes an answer only
  by Chief of staff or the maintainer (never a workflow run), and only while nothing claims a change:
  no fix commit, build or passing test on a live item (now or before), no fixed-in comment, no open
  or merged `Refs #N` pull request. An answer closes with `final --no-release`; a fix needs its
  release.
- **Who confirms what our side opened.** Its author is our account, so `Chief of staff` names the
  outside user who has the problem: `oss_issue.ts tester N --as WHO LOGIN --evidence <URL>`. From then
  on only their word confirms. Never from a workflow run, and never in place of an outside reporter,
  also of any issue its description mentions: they confirm there. `tester N --as WHO --undo --reason
  ...` takes a wrong name back, with their confirmations. The script checks who wrote the evidence;
  read that it shows this problem:
  - **a pull request**: the issue or comment where they reported it. Name them before they answer;
  - **an issue** that isn't [our own](closing.md#our-own-issues) (users had the problem, often upstream):
    their comment in it that reports the problem or brings the data we asked for from their setup. It may
    be named after they confirmed, but the confirmation is a later comment than the evidence, and the
    final's reviewer checks both. Then record the confirmation (`item N --as WHO set original --status
    reporter-confirmed --comment URL --quote ...`) and, once the release is out, nudge `--why "final due"`: the
    [final comment](final-comment.md) goes to them, star ask included.
- **An issue of our own, and its documented exceptions** (`own`, `exception`):
  [closing](closing.md#our-own-issues).
- **A close made outside the gate that needs no comment.** `record-close N --as WHO --evidence ...`
  records a pull request closed unmerged, or an issue closed as not planned or a duplicate, by a
  person (not an agent account), from outside a workflow run. A close as completed still needs the
  reporter's confirmation and `final`; an open issue is closed with `close`. A recorded close
  never counts as the gate's own: a run cannot reopen the maintainer's or reporter's close, and a
  later close shows in the audit as `closed-again`.
