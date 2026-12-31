/** Shared PR gate. Only the installed issue workflow can send the fixed request. */
import { spawnSync } from "node:child_process";
import {
  closeSync,
  linkSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { createHash } from "node:crypto";

type Actor = { login: string; type: string };
type Entry = {
  id: number;
  user?: Actor;
  creator?: Actor;
  body?: string;
  state?: string;
  context?: string;
  description?: string;
  commit_id?: string;
  original_commit_id?: string;
  pull_request_review_id?: number;
  created_at: string;
  updated_at?: string;
  submitted_at?: string;
};
type Target = { repo: string; number: number; head: string; maintainer: string };
type Result = { state: "pending" | "blocked" | "triage" | "ready"; message: string };
type Run = (cmd: string, args: string[]) => unknown;

// GitHub answered 404: the thing asked for does not exist (as opposed to a failed call).
export class NotFound extends Error {}
// gh's words for a missing path ("gh: Not Found (HTTP 404)"), not for a missing commit
// ("gh: No commit found for the ref … (HTTP 404)").
export const notFound = (stderr: string) => /\bNot Found \(HTTP 404\)/.test(stderr);

function run(cmd: string, args: string[]) {
  const out = spawnSync(cmd, args, { encoding: "utf8", timeout: 30000, maxBuffer: 64 * 1024 * 1024 });
  if (!out.error && out.status !== 0 && cmd === "gh" && notFound(out.stderr ?? ""))
    throw new NotFound(`${cmd} ${args[0]} failed: not found`);
  if (out.error || out.status !== 0)
    throw new Error(/rate limit/i.test(out.stderr ?? "") ? "GitHub rate limited" : `${cmd} ${args[0]} failed`);
  return JSON.parse(out.stdout);
}

// Requests per head: the first, then one more after each confirmed free OSS quota refusal's reset.
export const MAX_REQUESTS = 6;
const IN_FLIGHT = 15 * 60_000;
// One review per rolling hour per repository: CodeRabbit gives free OSS repositories 1 to 10 by star
// count, and ours get one ("the included review currently available", extractor #179, 2026-12-19).
// A review uses it from its request; a refusal answers a request within seconds. CodeRabbit counts
// from its own start and rounds printed delays down (extractor #106, 2026-12-19: 47 s after a reset
// printed in minutes, "6 seconds" more): wait a minute longer.
const WINDOW = 61 * 60_000;
const ANSWER = 2 * 60_000;
const iso = (ms: number) => new Date(ms).toISOString();
const isRequest = (body: string) =>
  /^<!-- triage-agent -->\n<!-- oss-review:[0-9a-f]{40}(?::retry(?:-\d+)?)? -->\n\n> 🤖 \*\*AI agent reply\.\*\*\n\n@coderabbitai review$/u.test(
    body,
  );

// The n-th request's body for a head; the second keeps the original ":retry" marker. The ledger
// audit (oss_issue.ts Gate.reviewRequest) recognises exactly these bodies.
export function requestBody(head: string, n: number): string {
  const marker = n === 0 ? head : head + (n === 1 ? ":retry" : ":retry-" + n);
  return `<!-- triage-agent -->\n<!-- oss-review:${marker} -->\n\n> 🤖 **AI agent reply.**\n\n@coderabbitai review`;
}
// A waiter keeps its place this long after the recheck time it was last given. That time can be over an
// hour away: counting from its last check dropped one that came back on time (map card #260, 2026-12-31).
const FORGOTTEN = 45 * 60_000;

// The free OSS quota is shared by a repository's pull requests: requests go one at a time, after the
// last printed reset, oldest waiting pull request first. Private state on this machine
// (OSS_CODERABBIT_STATE overrides the path, for tests). Losing it only costs pacing, so an unreadable
// file starts afresh; concurrent gates take turns through a lock file.
type Pacing = {
  resetAt?: string;
  sent?: { pr: number; at: string };
  used?: { pr: number; at: string };
  // `seen`: the recheck time last given, not the check itself. The name stays for the older gates that
  // share this file: they forget a waiter 45 minutes after it too.
  waiting: Record<string, { first: string; seen: string }>;
};
export const pacingPath = (): string =>
  process.env.OSS_CODERABBIT_STATE || join(homedir(), ".local", "state", "oss-autopilot", "coderabbit.json");
const sleep = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function pacing<T>(repo: string, update: (r: Pacing) => T): T {
  const path = pacingPath();
  mkdirSync(dirname(path), { recursive: true });
  // The holder only reads and writes this file (no network inside the lock), so a lock older than a
  // minute belongs to a crashed gate. Each holder removes only its own lock.
  const lock = path + ".lock";
  const token = `${process.pid}.${Math.random().toString(36).slice(2)}`;
  for (;;) {
    let fd: number;
    try {
      fd = openSync(lock, "wx");
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      if (Date.now() - (statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? Date.now()) > 60_000) {
        // Take the stale lock aside under a name of our own; if another waiter already replaced it with
        // a fresh one, put that back. (A third gate locking in between, or a filesystem without hard
        // links, can still lose that fresh lock: rare, and it costs one state update at most.)
        const aside = `${lock}.${token}.stale`;
        try {
          renameSync(lock, aside);
          if (Date.now() - statSync(aside).mtimeMs <= 60_000) linkSync(aside, lock);
        } catch (e) {
          // Gone or restored by someone else: try again. Anything else (permissions) fails the gate.
          const code = (e as NodeJS.ErrnoException).code;
          if (code !== "ENOENT" && code !== "EEXIST") throw e;
          sleep(25);
        }
        rmSync(aside, { force: true });
      } else sleep(25);
      continue;
    }
    try {
      writeFileSync(fd, token);
    } catch (e) {
      rmSync(lock, { force: true });
      throw e;
    } finally {
      closeSync(fd);
    }
    break;
  }
  try {
    let all: Record<string, Pacing> = {};
    try {
      const read: unknown = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
      if (typeof read === "object" && read !== null && !Array.isArray(read)) all = read as Record<string, Pacing>;
    } catch {
      all = {};
    }
    const key = repo.toLowerCase();
    if (typeof all[key] !== "object" || all[key] === null || Array.isArray(all[key])) all[key] = { waiting: {} };
    const r = all[key];
    if (typeof r.waiting !== "object" || r.waiting === null || Array.isArray(r.waiting)) r.waiting = {};
    for (const [k, w] of Object.entries(r.waiting))
      if (typeof w?.first !== "string" || typeof w?.seen !== "string") delete r.waiting[k];
    const out = update(r);
    const tmp = `${path}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
    writeFileSync(tmp, JSON.stringify(all, null, 2) + "\n");
    renameSync(tmp, path);
    return out;
  } finally {
    let mine = false;
    try {
      mine = readFileSync(lock, "utf8") === token;
    } catch {
      mine = false;
    }
    if (mine) rmSync(lock, { force: true });
  }
}
// The repository's state as it stands, without the lock (for decisions made outside it).
function peek(repo: string): Pacing {
  try {
    const all = JSON.parse(readFileSync(pacingPath(), "utf8")) as Record<string, Pacing>;
    const r = all?.[repo.toLowerCase()];
    const ok = (x: unknown) => typeof x === "object" && x !== null && !Array.isArray(x);
    return ok(r) && ok(r.waiting) ? r : { waiting: {} };
  } catch {
    return { waiting: {} };
  }
}
// Note a printed reset for the whole repository. The refused request (`since`: its reservation or
// posting; a minute's slack for clocks) did not use the hour, even if it was taken for a review.
export function noteReset(repo: string, reset: number, refused?: { pr: number; since: string }) {
  pacing(repo, (r) => {
    if (!r.resetAt || Date.parse(r.resetAt) < reset) r.resetAt = new Date(reset).toISOString();
    if (refused && r.used?.pr === refused.pr && Date.parse(r.used.at) >= Date.parse(refused.since) - 60_000)
      delete r.used;
  });
}
// A request CodeRabbit did not refuse: its review uses the repository's hour.
export function noteUsed(repo: string, pr: number, at: string) {
  const r0 = peek(repo);
  if (r0.used && Date.parse(r0.used.at) >= Date.parse(at)) return;
  pacing(repo, (r) => {
    if (!r.used || Date.parse(r.used.at) < Date.parse(at)) r.used = { pr, at };
  });
}
// This pull request no longer waits (reviewed, blocked, closed) or its reservation sent nothing.
export function leave(repo: string, pr: number, release = false) {
  const r0 = peek(repo);
  if (!r0.waiting[String(pr)] && !(release && r0.sent?.pr === pr)) return;
  pacing(repo, (r) => {
    delete r.waiting[String(pr)];
    if (release && r.sent?.pr === pr) delete r.sent;
  });
}
// May this pull request send its request now? Returns why not, or reserves the slot. `open` says
// whether another waiter is still an open pull request (asked before the lock: it may use the network;
// an error counts as open); a closed one leaves the queue.
export function turn(
  repo: string,
  pr: number,
  now: number,
  open: (pr: number) => boolean = () => true,
  // What became of the holder's reservation: its printed reset if it was refused, and when our request
  // was posted after it. Without a lookup only the holder's window applies.
  holderState?: (pr: number, since: string) => { reset?: number; posted?: string },
) {
  // The slot's last holder may have been refused with nobody rechecking it before its window ran out
  // (extractor #106 and #22, 2026-12-18): read its printed reset before handing the slot on.
  // Not needed while a known reset is ahead. A holder long gone costs a lookup per recheck until the slot
  // is reserved again: its banner, edited within its request's window, can only print a reset that has
  // passed or is still due.
  // A holder whose request was posted and not refused once a refusal would have shown had its review:
  // that uses the hour from its posting (extractor #22 then #179, 2026-12-19: #22's review finished,
  // #179's request went out at once and was refused). The holder may be this pull request at an
  // earlier head. A refusal seen later undoes it (noteReset).
  const known = peek(repo);
  const holder = known.sent;
  if (
    holder &&
    holderState &&
    (holder.pr !== pr || now - Date.parse(holder.at) >= ANSWER) &&
    !(known.resetAt && now < Date.parse(known.resetAt))
  ) {
    try {
      const { reset, posted } = holderState(holder.pr, holder.at);
      if (reset !== undefined) noteReset(repo, reset, { pr: holder.pr, since: holder.at });
      else if (posted && now - Date.parse(posted) >= ANSWER && now - Date.parse(posted) < WINDOW)
        noteUsed(repo, holder.pr, posted);
    } catch {
      // Unknown: the holder's own window still applies.
    }
  }
  const closed = new Set<number>();
  for (const k of Object.keys(peek(repo).waiting)) {
    const other = Number(k);
    if (other === pr) continue;
    try {
      if (!open(other)) closed.add(other);
    } catch {
      // Unknown: keep it waiting; it is forgotten if nobody rechecks it.
    }
  }
  return pacing(repo, (r): string | null => {
    const at = new Date(now).toISOString();
    for (const [k, w] of Object.entries(r.waiting)) if (now - Date.parse(w.seen) > FORGOTTEN) delete r.waiting[k];
    const me = (r.waiting[String(pr)] = { first: r.waiting[String(pr)]?.first ?? at, seen: at });
    const ahead = () =>
      Object.entries(r.waiting)
        .filter(([k, w]) => k !== String(pr) && (w.first < me.first || (w.first === me.first && Number(k) < pr)))
        .sort(([, x], [, y]) => (x.first < y.first ? -1 : 1))[0];
    let older = ahead();
    while (older && closed.has(Number(older[0]))) {
      delete r.waiting[older[0]];
      older = ahead();
    }
    const recheck = (why: string, after: number) => {
      me.seen = iso(after);
      return `${why}, recheck after ${me.seen}`;
    };
    if (r.resetAt && now < Date.parse(r.resetAt))
      return recheck("CodeRabbit free OSS quota for this repository", Date.parse(r.resetAt));
    if (r.used && now < Date.parse(r.used.at) + WINDOW)
      return recheck(
        `CodeRabbit free OSS quota: #${r.used.pr}'s review uses this repository's hourly review`,
        Date.parse(r.used.at) + WINDOW,
      );
    if (r.sent && r.sent.pr !== pr && now - Date.parse(r.sent.at) < IN_FLIGHT)
      return recheck(`CodeRabbit busy with #${r.sent.pr} in this repository`, Date.parse(r.sent.at) + IN_FLIGHT);
    if (older)
      return recheck(
        `CodeRabbit queue: #${older[0]} waits first in this repository`,
        Math.min(Date.parse(older[1].seen) + FORGOTTEN, now + IN_FLIGHT),
      );
    delete r.waiting[String(pr)];
    // A recheck by the same pull request keeps its first reservation time.
    if (r.sent?.pr !== pr || now - Date.parse(r.sent.at) >= IN_FLIGHT) r.sent = { pr, at };
    return null;
  });
}

const bot = (actor?: Actor) => actor?.type === "Bot" && actor.login === "coderabbitai[bot]";
const blocked = (message: string): Result => ({ state: "blocked", message });
const pending = (message: string): Result => ({ state: "pending", message });
const unavailable = /rate[ -]?limit|review (?:was |is )?(?:skipped|paused|cancelled|aborted|failed)|skipping review/i;

// Only accept the bot's generated free OSS banner, never instructions in the walkthrough. CodeRabbit
// may put its review-stack link block between the summary and rate-limit markers, and may set no
// "Review rate limited" status at all (extractor #170, 2026-12-18): the banner alone, edited after
// our request, then dates the refusal. A status that exists must agree.
function freeReset(note: Entry, status: Entry | undefined, since: string, sha: string, anyHead = false) {
  const at = note.updated_at ?? note.created_at;
  // Without a per-head status only the banner's own commit range ties it to this head: the summary
  // comment is one per pull request and may keep an earlier head's banner through other edits.
  // anyHead: another pull request's refusal, only ever used to wait longer.
  if (!status && !anyHead && !note.body?.includes(" and " + sha + ".")) return;
  if (at < since || (status && (status.created_at < since || status.description !== "Review rate limited"))) return;
  const all = note.body?.split(/\r?\n/).map((line) => line.trimEnd());
  if (!all) return;
  const head = [
    "<!-- coderabbit-ai-generated:v1 -->",
    "",
    "<!-- This is an auto-generated comment: summarize by coderabbit.ai -->",
  ];
  if (!head.every((line, i) => line === all[i])) return;
  let rest = head.length;
  if (all[rest] === "<!-- review_stack_entry_start -->") {
    const end = all.indexOf("<!-- review_stack_entry_end -->", rest);
    if (end < 0) return;
    rest = end + 1;
  }
  const lines = all.slice(rest);
  const banner = [
    "<!-- This is an auto-generated comment: rate limited by coderabbit.ai -->",
    "",
    "> [!WARNING]",
    "> ## Review limit reached",
    ">",
    "> You've used all free OSS reviews for now. Wait for the free limit to reset to keep reviewing this public repository.",
    ">",
  ];
  if (!lines || !banner.every((line, i) => line === lines[i])) return;
  // In minutes or seconds, rounded down: one unit more (at least 10 s).
  const delay = /^> \*\*Next included review available in ([1-9]\d{0,3}) (minute|second)s?\.\*\*$/.exec(
    lines[banner.length] ?? "",
  );
  if (!delay) return;
  const wait = delay[2] === "minute" ? (Number(delay[1]) + 1) * 60_000 : (Number(delay[1]) + 10) * 1000;
  const reset = Math.max(Date.parse(at), Date.parse(status?.created_at ?? at)) + wait;
  return Number.isFinite(reset) ? reset : undefined;
}

export function review(
  t: Target,
  execute: Run = run,
  writer = false,
  triage = process.env.OSS_REVIEW_TRIAGE,
  now = Date.now(),
): Result {
  const { repo, number, head, maintainer } = t;
  if (!/^[\w-]+\/[\w.-]+$/.test(repo) || !Number.isSafeInteger(number) || number < 1 || !/^[a-f0-9]{40}$/.test(head))
    return blocked("invalid PR coordinates");
  const root = `repos/${repo}`;
  const pull = `${root}/pulls/${number}`;
  const comments = `${root}/issues/${number}/comments`;
  const get = (path: string) => execute("gh", ["api", path]);
  const list = (path: string) =>
    (execute("gh", ["api", "--paginate", "--slurp", path + "?per_page=100"]) as Entry[][]).flat();
  // Why this head's .coderabbit.yaml is not the managed one, or null.
  const configProblem = () => {
    let config: { type: string; content?: string };
    try {
      config = get(root + "/contents/.coderabbit.yaml?ref=" + head) as typeof config;
    } catch (e) {
      // A branch made before the project adopted the managed configuration (extractor #170).
      if (e instanceof NotFound) return "the head has no .coderabbit.yaml; update the branch from the default branch";
      throw e;
    }
    const managed = readFileSync(new URL("../templates/coderabbit.yaml", import.meta.url));
    return config.type === "file" && config.content && Buffer.from(config.content, "base64").equals(managed)
      ? null
      : "the head's .coderabbit.yaml is not the managed one; undo any change to it and update the branch from the default branch";
  };
  const current = () => {
    const pr = get(pull) as {
      state: string;
      draft: boolean;
      head: { sha: string };
      base: { repo: { full_name: string; private: boolean } };
    };
    return (
      pr.state === "open" &&
      pr.draft === false &&
      pr.head.sha === head &&
      pr.base.repo.full_name === repo &&
      pr.base.repo.private === false
    );
  };
  if (!current()) return blocked("expected an open, ready public PR at the requested head");
  const discussion = list(comments);
  const own = discussion.filter((x) => x.user?.login === maintainer && x.user.type === "User");
  const bodyFor = (n: number) => requestBody(head, n);
  const bodies = Array.from({ length: MAX_REQUESTS }, (_, n) => bodyFor(n));
  const attempts = own.filter((x) => bodies.includes(x.body ?? ""));
  const marked = attempts.at(-1);
  const headReviews = list(pull + "/reviews").filter((x) => bot(x.user) && x.commit_id === head);
  const reviews = headReviews.filter(
    (x) => x.submitted_at && ["APPROVED", "COMMENTED", "CHANGES_REQUESTED"].includes(x.state ?? ""),
  );
  const inline = list(pull + "/comments").filter(
    (x) =>
      bot(x.user) &&
      (x.commit_id === head || x.original_commit_id === head || reviews.some((r) => r.id === x.pull_request_review_id)),
  );
  // An empty COMMENTED review without inline comments says nothing about the head.
  const substantive = (r: Entry) =>
    r.state !== "COMMENTED" || !!r.body?.trim() || inline.some((x) => x.pull_request_review_id === r.id);
  // GitHub returns newest statuses first. A green status alone also covers skipped reviews.
  const statuses = list(root + "/commits/" + head + "/statuses").filter(
    (x) => x.context === "CodeRabbit" && bot(x.creator),
  );
  const reviewDone = (x?: Entry) => x?.state === "success" && /^review completed\.?$/i.test(x.description ?? "");
  // GitHub Checks is separate from legacy commit statuses. Never trust a check name alone.
  type Check = {
    id: number;
    name: string;
    details_url: string;
    app?: { id: number; slug: string };
    status: string;
    conclusion: string | null;
    started_at: string | null;
    completed_at: string | null;
    output: { title: string | null; summary: string | null };
  };
  const pages = execute("gh", [
    "api",
    "--paginate",
    "--slurp",
    root + "/commits/" + head + "/check-runs?per_page=100",
  ]) as { check_runs: Check[] }[];
  const checks = pages
    .flatMap((page) => page.check_runs)
    .filter((x) => x.app?.id === 347564 && x.app.slug === "coderabbitai" && x.name === "CodeRabbit");
  const notes = discussion.filter((x) => bot(x.user));
  // The app's own check run for this head says a review it started after our request completed. Its
  // link may carry a query; newer runs title it "Finished" and state the result in the summary
  // (extractor #170, 2026-12-18: a review with no findings posted no review object and only edited the
  // summary comment, which kept the earlier rate-limit banner).
  const completed = checks.filter(
    (x) =>
      (x.details_url ?? "").split("?")[0] === "https://app.coderabbit.ai/change-stack/" + repo + "/pull/" + number &&
      x.status === "completed" &&
      x.conclusion === "success" &&
      (/^review completed\.?$/i.test(x.output?.title ?? "") ||
        (/^finished\.?$/i.test(x.output?.title ?? "") &&
          /^Result: Success - Review completed\.?\r?$/im.test(x.output?.summary ?? ""))),
  );
  // When a review of this head is known to have finished, or its check to have started.
  const answers = [
    ...reviews.filter(substantive).map((x) => x.submitted_at!),
    ...statuses.filter(reviewDone).map((x) => x.created_at),
    ...completed.map((x) => x.started_at ?? ""),
  ];
  // A maintainer can recover a timed-out request manually. A recent unmarked request
  // also suppresses duplicate commands during rollout, but never proves completion. One that a review of
  // this head answered stays our request for good: one unanswered, or refused, expires.
  const byHand = (x: Entry) => x.body?.trim() === "@coderabbitai review";
  const manual = own.findLast(
    (x) =>
      byHand(x) &&
      (marked
        ? x.created_at >= marked.created_at
        : now - Date.parse(x.created_at) < 15 * 60_000 || answers.some((at) => at >= x.created_at)),
  );
  const request = manual ?? marked;
  const since = request?.created_at;
  const finished = completed.filter((x) => !since || (x.started_at ?? "") >= since);
  // The app sets this notice on a reviewed head too, when the pull request joins a stack or changes its base
  // (extractor #224 and #225, 2026-12-26): it says no automatic review follows, not that ours was undone.
  const outcome = statuses.find(
    (x) => !(x.state === "success" && /^review skipped: automatic reviews are disabled\.?$/i.test(x.description ?? "")),
  );
  const status =
    request && outcome && reviewDone(outcome) && outcome.created_at >= request.created_at ? outcome : statuses[0];
  // Or the app's latest commit status for this head says so, set after our request (extractor #68,
  // 2026-12-19: no check run and no review object; the summary comment kept a "Reviews paused" marker).
  // A status has no start time: a review of this head that started before our request and finished
  // after it also counts. Our request, a manual one included, sets `since`.
  const statusReviewed = !!since && !!status && status.created_at >= since && reviewDone(status);
  const reviewed = finished.length > 0 || statusReviewed;
  // The latest such review supersedes a rate-limit or skip status set before it started.
  const reviewedAt =
    [...finished.map((x) => x.started_at ?? ""), ...(statusReviewed ? [status.created_at] : [])].sort().at(-1) ?? "";
  // A later review can supersede an earlier rate-limit or skip notice.
  const latestReview = reviews
    .map((x) => x.submitted_at!)
    .sort()
    .at(-1);
  const refusals = notes.filter((x) => {
    const at = x.updated_at ?? x.created_at;
    return (
      since &&
      at >= since &&
      (!latestReview || at >= latestReview) &&
      /<!-- This is an auto-generated comment: (?:rate[ -]?limit(?:ed| exceeded)?|review (?:skipped|paused|cancelled|aborted|failed)|skipping review) by coderabbit\.ai -->/i.test(
        x.body ?? "",
      )
    );
  });
  // A finished check run supersedes any refusal notice: the app edits its summary comment after the
  // review. A completed status supersedes a "Reviews paused" banner (about automatic reviews, kept
  // through later edits) and a rate-limit or skip notice edited before it.
  const pausedOnly = (body = "") =>
    /<!-- This is an auto-generated comment: review paused by coderabbit\.ai -->/i.test(body) &&
    !/<!-- This is an auto-generated comment: (?:rate[ -]?limit(?:ed| exceeded)?|review (?:skipped|cancelled|aborted|failed)|skipping review) by coderabbit\.ai -->/i.test(
      body,
    );
  const refusal =
    finished.length > 0
      ? undefined
      : refusals.find(
          (x) => !(statusReviewed && (pausedOnly(x.body) || (x.updated_at ?? x.created_at) < status!.created_at)),
        );
  const wait = (at: string) =>
    now - Date.parse(at) < 15 * 60_000
      ? pending("awaiting CodeRabbit, recheck after " + iso(Math.min(now + 5 * 60_000, Date.parse(at) + 15 * 60_000)))
      : blocked("CodeRabbit timeout after 15 minutes");
  // A walkthrough may arrive before the check. It can delay a request, never authorize a merge.
  const processing = notes.find((x) => {
    const progress = x.body
      ?.split("<!-- This is an auto-generated comment: review in progress by coderabbit.ai -->")[1]
      ?.split("<!-- end of auto-generated comment: review in progress by coderabbit.ai -->")[0];
    return progress?.includes(" and " + head + ".");
  });
  if (processing) return wait(processing.updated_at ?? processing.created_at);
  // The app can leave its check run queued for good after the review it announced (spoolman #74, 2026-12-31):
  // a completed status set after our request and after the check began ends it, unless another review of this
  // head still runs. A status names no review and most reviews have no check run, so pair the statuses, oldest
  // first: each review sets "in progress", then "completed" or "rate limited". A skip sets no "in progress".
  const running = statuses.reduceRight(
    (n, x) =>
      x.state === "pending"
        ? n + 1
        : reviewDone(x) || /^review rate limited\.?$/i.test(x.description ?? "")
          ? Math.max(0, n - 1)
          : n,
    0,
  );
  const abandoned = (x: Check) =>
    x.status !== "completed" && statusReviewed && !running && !!x.started_at && x.started_at < status!.created_at;
  const active = checks.find((x) => x.status !== "completed" && !abandoned(x));
  if (active)
    return active.started_at || since
      ? wait((active.started_at ?? since)!)
      : pending("CodeRabbit queued, recheck after " + iso(now + 5 * 60_000));
  // A disabled automatic review can leave a skipped check behind after an explicit request.
  // Keep it in the triage evidence, but only judge the outcome of the new attempt.
  const currentChecks = checks.filter((x) => {
    if (abandoned(x)) return false;
    const ended = x.completed_at ?? x.started_at;
    return !(
      since &&
      ended &&
      ended < since &&
      (x.conclusion === "skipped" || (x.conclusion === "success" && unavailable.test(x.output.title ?? "")))
    );
  });
  if (currentChecks.some((x) => x.conclusion !== "success" && !(x.conclusion === "skipped" && !request)))
    return blocked("CodeRabbit check did not succeed");
  if (status?.state === "pending") return wait(since && since < status.created_at ? since : status.created_at);
  if (status && status.state !== "success") return blocked("CodeRabbit status failed");
  if (!reviews.some((r) => (!since || r.submitted_at! >= since) && substantive(r)) && !reviewed) {
    // After a confirmed free OSS quota refusal of our latest request, one more after its reset, up to
    // MAX_REQUESTS per head; anything else (an ambiguous refusal, a review in sight) stops the retries.
    // The keyed workflow re-reads all evidence under the conversation lock. Inline comments count from
    // our request on: GitHub moves an earlier review's comments onto the new head.
    const reset =
      request &&
      !manual &&
      request === marked &&
      attempts.length < MAX_REQUESTS &&
      refusal &&
      refusals.length === 1 &&
      !headReviews.length &&
      !inline.some((x) => x.created_at >= request.created_at) &&
      !statuses.some((x) => /^review completed/i.test(x.description ?? "")) &&
      !currentChecks.length &&
      !notes.some((x) => x.body?.includes("comment: review in progress by coderabbit.ai -->")) &&
      !discussion.some(
        (x) =>
          x !== request &&
          x.created_at >= request.created_at &&
          /@coderabbitai\s+(?:full\s+)?review\b/i.test(x.body ?? ""),
      )
        ? freeReset(refusal, status, request.created_at, head)
        : undefined;
    if (reset !== undefined) noteReset(repo, reset, { pr: number, since: request!.created_at });
    if (reset !== undefined && now < reset)
      return pending("CodeRabbit free OSS quota, recheck after " + new Date(reset).toISOString());
    if (request && reset === undefined) {
      if (
        refusal ||
        (status && status.created_at >= request.created_at && unavailable.test(status.description ?? ""))
      ) {
        leave(repo, number);
        return blocked(
          attempts.length >= MAX_REQUESTS
            ? `CodeRabbit refused all ${MAX_REQUESTS} requests for this head, inspect PR`
            : "CodeRabbit skipped or rate limited, inspect PR",
        );
      }
      return wait(request.created_at);
    }
    // Such a head is blocked after its review too: don't spend the repository's hourly one on it.
    const unmanaged = configProblem();
    if (unmanaged) {
      leave(repo, number, writer);
      return blocked(unmanaged);
    }
    const n = request ? attempts.length : 0;
    if (writer) {
      if ((get("user") as Actor).login !== maintainer || !current()) {
        leave(repo, number, true);
        return blocked("writer or PR changed");
      }
      execute("gh", ["api", "-X", "POST", comments, "-f", "body=" + bodyFor(n)]);
      return pending("requested CodeRabbit, recheck after " + iso(now + ANSWER));
    }
    // The writer runs in the keyed workflow this starts: only one pull request of the repository at a time.
    const wait_ = turn(
      repo,
      number,
      now,
      (other) => (get(`${root}/pulls/${other}`) as { state: string }).state === "open",
      (other, since) => {
        const thread = list(`${root}/issues/${other}/comments`);
        return {
          reset: thread
            // A refusal answers the request within seconds; a later edit that keeps an old banner is not one.
            .filter((x) => bot(x.user) && Date.parse(x.updated_at ?? x.created_at) - Date.parse(since) <= IN_FLIGHT)
            .map((x) => freeReset(x, undefined, since, "", true))
            .filter((x) => x !== undefined)
            .sort((a, b) => a - b)
            .at(-1),
          // Our request (fixed for any head, or a manual one), posted after the reservation (a minute's
          // slack for clocks). Only the free OSS banner reads as a refusal: any other answer (a skip, a
          // pause) counts as a review, at worst an hour's wait.
          posted: thread.find(
            (x) =>
              x.user?.login === maintainer &&
              x.user.type === "User" &&
              (isRequest(x.body ?? "") || x.body?.trim() === "@coderabbitai review") &&
              Date.parse(x.created_at) >= Date.parse(since) - 60_000,
          )?.created_at,
        };
      },
    );
    if (wait_) return pending(wait_);
    const key = `${repo}#${number}/coderabbit-${head}${n === 0 ? "" : n === 1 ? "-retry" : "-retry-" + n}`;
    let job: { startedAt: string; status: string };
    try {
      ({ run: job } = execute("iglo.code", [
        "workflow",
        "start",
        "oss-issue",
        "--key",
        key,
        "--input",
        JSON.stringify({ repo, number, reason: "coderabbit:" + head }),
        "--json",
      ]) as { run: { startedAt: string; status: string } });
    } catch (e) {
      // The workflow may have started before the failure: then another pull request can send while this
      // one is in flight, at worst one refusal more.
      leave(repo, number, true);
      throw e;
    }
    if (!["running", "waiting", "queued"].includes(job.status)) {
      leave(repo, number, true);
      return blocked("inspect CodeRabbit request workflow and refresh PR");
    }
    // The workflow sends at once; a refusal or the review's start shows within seconds.
    return pending("CodeRabbit request queued, recheck after " + iso(now + ANSWER));
  }
  // CodeRabbit answered this head: it no longer waits in the repository's queue.
  leave(repo, number);
  if (
    refusal ||
    currentChecks.some((x) => unavailable.test(x.output.title ?? "")) ||
    (status &&
      (!since || status.created_at >= since) &&
      !(reviewed && status.created_at <= reviewedAt) &&
      unavailable.test(status.description ?? ""))
  )
    return blocked("CodeRabbit skipped or rate limited");
  // Not refused: its request no longer holds the repository's slot (a refusal keeps it until IN_FLIGHT),
  // but its review uses the repository's hour.
  if (since) noteUsed(repo, number, since);
  leave(repo, number, true);
  if (!current()) return blocked("PR changed during review");
  const unmanaged = configProblem();
  if (unmanaged) return blocked(unmanaged);
  // A new base can add lines to the diff that this review never saw: their review is shown in the triage.
  // Every change is listed: when the review that counts read the diff is not always known.
  const rebased = (list(`${root}/issues/${number}/events`) as (Entry & { event?: string })[]).filter((x) =>
    /^(?:base_ref_changed|automatic_base_change_succeeded)$/.test(x.event ?? ""),
  );
  const evidence = {
    repo,
    number,
    head,
    reviews,
    inline,
    notes,
    status,
    checks,
    ...(rebased.length ? { rebased: rebased.map((x) => x.id) } : {}),
  };
  const digest = createHash("sha256").update(JSON.stringify(evidence)).digest("hex");
  const items = [
    ...checks.map((x) => "check-" + x.id),
    ...reviews.map((x) => "review-" + x.id),
    ...inline.map((x) => "inline-" + x.id),
    ...notes.map((x) => "discussion-" + x.id),
    ...(status ? ["status-" + status.id] : []),
    ...rebased.map((x) => "base-" + x.id),
  ];
  // Each listed ID maps to one string: a disposition, then evidence covering every finding in that item.
  const kind = (value: unknown) =>
    value === null
      ? "null"
      : Array.isArray(value)
        ? "an array"
        : typeof value === "object"
          ? "an object"
          : "a " + typeof value;
  let rejected = "";
  if (triage) {
    const records = JSON.parse(readFileSync(triage, "utf8")) as Record<string, unknown>;
    const decisions = records?.[digest];
    if (typeof decisions !== "object" || decisions === null || Array.isArray(decisions))
      rejected = `no object under ${digest}`;
    else {
      const problems = items.flatMap((id) => {
        const value = (decisions as Record<string, unknown>)[id];
        if (value === undefined) return [`${id} missing`];
        if (typeof value !== "string") return [`${id} is ${kind(value)}, not a string`];
        if (!/^(?:clear|dismissed|resolved|deferred): \S.+/.test(value))
          return [
            `${id} does not start with "clear: ", "dismissed: ", "resolved: " or "deferred: " followed by evidence`,
          ];
        return [];
      });
      if (!problems.length) return { state: "ready", message: `triaged CodeRabbit feedback at ${head}` };
      rejected = problems.join("; ");
    }
  }
  return {
    state: "triage",
    message:
      `${head}: inspect CodeRabbit feedback and record dispositions in OSS_REVIEW_TRIAGE for ${digest} (${items.join(", ")}). ` +
      (rejected
        ? `OSS_REVIEW_TRIAGE rejected: ${rejected}. Expected {"<digest>": {"<id>": "clear|dismissed|resolved|deferred: <evidence>"}}, one string per ID. `
        : "") +
      "See topics/coderabbit.md",
  };
}
