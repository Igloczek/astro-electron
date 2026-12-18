/** Shared PR gate. Only the installed issue workflow can send the fixed request. */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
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

function run(cmd: string, args: string[]) {
  const out = spawnSync(cmd, args, { encoding: "utf8", timeout: 30000, maxBuffer: 64 * 1024 * 1024 });
  if (out.error || out.status !== 0)
    throw new Error(/rate limit/i.test(out.stderr ?? "") ? "GitHub rate limited" : `${cmd} ${args[0]} failed`);
  return JSON.parse(out.stdout);
}

const bot = (actor?: Actor) => actor?.type === "Bot" && actor.login === "coderabbitai[bot]";
const blocked = (message: string): Result => ({ state: "blocked", message });
const pending = (message: string): Result => ({ state: "pending", message });
const unavailable = /rate[ -]?limit|review (?:was |is )?(?:skipped|paused|cancelled|aborted|failed)|skipping review/i;

// Only accept the bot's generated free OSS banner, never instructions in the walkthrough. CodeRabbit
// may put its review-stack link block between the summary and rate-limit markers, and may set no
// "Review rate limited" status at all (extractor #170, 2026-12-18): the banner alone, edited after
// our request, then dates the refusal. A status that exists must agree.
function freeReset(note: Entry, status: Entry | undefined, since: string, sha: string) {
  const at = note.updated_at ?? note.created_at;
  // Without a per-head status only the banner's own commit range ties it to this head: the summary
  // comment is one per pull request and may keep an earlier head's banner through other edits.
  if (!status && !note.body?.includes(" and " + sha + ".")) return;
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
  const delay = /^> \*\*Next included review available in ([1-9]\d{0,3}) minutes?\.\*\*$/.exec(
    lines[banner.length] ?? "",
  );
  if (!delay) return;
  const reset = Math.max(Date.parse(at), Date.parse(status?.created_at ?? at)) + Number(delay[1]) * 60_000;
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
  const body = `<!-- triage-agent -->\n<!-- oss-review:${head} -->\n\n> 🤖 **AI agent reply.**\n\n@coderabbitai review`;
  const discussion = list(comments);
  const own = discussion.filter((x) => x.user?.login === maintainer && x.user.type === "User");
  const retryBody = body.replace(head, head + ":retry");
  const attempts = own.filter((x) => x.body === body || x.body === retryBody);
  const marked = attempts.at(-1);
  // A maintainer can recover a timed-out request manually. A recent unmarked request
  // also suppresses duplicate commands during rollout, but never proves completion.
  const manual = own.findLast(
    (x) =>
      x.body?.trim() === "@coderabbitai review" &&
      (marked ? x.created_at >= marked.created_at : now - Date.parse(x.created_at) < 15 * 60_000),
  );
  const request = manual ?? marked;
  const headReviews = list(pull + "/reviews").filter((x) => bot(x.user) && x.commit_id === head);
  const reviews = headReviews.filter(
    (x) => x.submitted_at && ["APPROVED", "COMMENTED", "CHANGES_REQUESTED"].includes(x.state ?? ""),
  );
  const inline = list(pull + "/comments").filter(
    (x) =>
      bot(x.user) &&
      (x.commit_id === head || x.original_commit_id === head || reviews.some((r) => r.id === x.pull_request_review_id)),
  );
  // GitHub returns newest statuses first. A green status alone also covers skipped reviews.
  const statuses = list(root + "/commits/" + head + "/statuses").filter(
    (x) => x.context === "CodeRabbit" && bot(x.creator),
  );
  const status = statuses[0];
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
  const since = request?.created_at;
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
  const refusal = refusals[0];
  const wait = (at: string) =>
    now - Date.parse(at) < 15 * 60_000
      ? pending("awaiting CodeRabbit")
      : blocked("CodeRabbit timeout after 15 minutes");
  // A walkthrough may arrive before the check. It can delay a request, never authorize a merge.
  const processing = notes.find((x) => {
    const progress = x.body
      ?.split("<!-- This is an auto-generated comment: review in progress by coderabbit.ai -->")[1]
      ?.split("<!-- end of auto-generated comment: review in progress by coderabbit.ai -->")[0];
    return progress?.includes(" and " + head + ".");
  });
  if (processing) return wait(processing.updated_at ?? processing.created_at);
  const active = checks.find((x) => x.status !== "completed");
  if (active) return active.started_at || since ? wait((active.started_at ?? since)!) : pending("CodeRabbit queued");
  // A disabled automatic review can leave a skipped check behind after an explicit request.
  // Keep it in the triage evidence, but only judge the outcome of the new attempt.
  const currentChecks = checks.filter((x) => {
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
  const reviewed = checks.some(
    (x) =>
      x.details_url === "https://app.coderabbit.ai/change-stack/" + repo + "/pull/" + number &&
      x.conclusion === "success" &&
      /^review completed\.?$/i.test(x.output.title ?? "") &&
      (!since || (x.started_at ?? "") >= since),
  );
  const completed =
    marked &&
    since &&
    status &&
    status.created_at >= since &&
    status.state === "success" &&
    /^review completed\.?$/i.test(status.description ?? "");
  if (
    !reviews.some(
      (r) =>
        (!since || r.submitted_at! >= since) &&
        (r.state !== "COMMENTED" || r.body?.trim() || inline.some((x) => x.pull_request_review_id === r.id)),
    ) &&
    !reviewed &&
    !completed
  ) {
    // One extra attempt per head, even if the banner is edited or the retry is refused.
    // The keyed workflow re-reads all evidence under the conversation lock.
    const reset =
      request &&
      !manual &&
      attempts.length === 1 &&
      request.body === body &&
      refusal &&
      refusals.length === 1 &&
      !headReviews.length &&
      !inline.length &&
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
    if (reset !== undefined && now < reset)
      return pending("CodeRabbit free OSS quota, recheck after " + new Date(reset).toISOString());
    if (request && reset === undefined) {
      if (refusal || (status && status.created_at >= request.created_at && unavailable.test(status.description ?? "")))
        return blocked("CodeRabbit skipped or rate limited, inspect PR");
      return wait(request.created_at);
    }
    if (writer) {
      if ((get("user") as Actor).login !== maintainer || !current()) return blocked("writer or PR changed");
      execute("gh", ["api", "-X", "POST", comments, "-f", "body=" + (request ? retryBody : body)]);
      return pending("requested CodeRabbit");
    }
    const key = `${repo}#${number}/coderabbit-${head}${request ? "-retry" : ""}`;
    const { run: job } = execute("iglo.code", [
      "workflow",
      "start",
      "oss-issue",
      "--key",
      key,
      "--input",
      JSON.stringify({ repo, number, reason: "coderabbit:" + head }),
      "--json",
    ]) as { run: { startedAt: string; status: string } };
    if (!["running", "waiting", "queued"].includes(job.status))
      return blocked("inspect CodeRabbit request workflow and refresh PR");
    return pending("CodeRabbit request queued");
  }
  if (
    refusal ||
    currentChecks.some((x) => unavailable.test(x.output.title ?? "")) ||
    (status && (!since || status.created_at >= since) && unavailable.test(status.description ?? ""))
  )
    return blocked("CodeRabbit skipped or rate limited");
  if (!current()) return blocked("PR changed during review");
  const config = get(root + "/contents/.coderabbit.yaml?ref=" + head) as { type: string; content?: string };
  if (
    config.type !== "file" ||
    !config.content ||
    !Buffer.from(config.content, "base64").equals(
      readFileSync(new URL("../templates/coderabbit.yaml", import.meta.url)),
    )
  )
    return blocked("unexpected CodeRabbit configuration at PR head");
  const evidence = { repo, number, head, reviews, inline, notes, status, checks };
  const digest = createHash("sha256").update(JSON.stringify(evidence)).digest("hex");
  const items = [
    ...checks.map((x) => "check-" + x.id),
    ...reviews.map((x) => "review-" + x.id),
    ...inline.map((x) => "inline-" + x.id),
    ...notes.map((x) => "discussion-" + x.id),
    ...(status ? ["status-" + status.id] : []),
  ];
  if (triage) {
    const records = JSON.parse(readFileSync(triage, "utf8")) as Record<string, Record<string, unknown>>;
    const decisions = records[digest];
    if (
      decisions &&
      items.every(
        (id) =>
          typeof decisions[id] === "string" && /^(?:clear|dismissed|resolved): \S.+/.test(decisions[id] as string),
      )
    )
      return { state: "ready", message: `triaged CodeRabbit feedback at ${head}` };
  }
  return {
    state: "triage",
    message: `${head}: inspect CodeRabbit feedback and record dispositions in OSS_REVIEW_TRIAGE for ${digest} (${items.join(", ")}). See topics/coderabbit.md`,
  };
}
