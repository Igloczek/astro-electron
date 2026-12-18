#!/usr/bin/env bun
/**
 * Check a project's vendored OSS autopilot playbook, its config and its AGENTS.md.
 *
 * Usage: bun .agent/oss/bin/oss_check.ts [--root PATH] [--upstream] [--json]
 *        bun .agent/oss/bin/oss_check.ts --pr N [--message-file F]   (before every merge)
 *
 *   --root      the project checkout (default: the git top level of the current directory)
 *   --upstream  also compare the vendored copy with the playbook on oss-autopilot's default branch
 *   --json      print the result as JSON
 *   --pr N      request/check CodeRabbit (trusted checkout only) and check pull request N closes no issue: no closing keyword in its title, body, commits or the
 *               squash message (--message-file), and GitHub links no issue to close (standing rule 7)
 *
 * Exit status: 0 all good, 1 problems found, 2 a check could not run (fails closed).
 * Built-ins only (zero runtime dependencies). Shared by the upstream lint (scripts/lint.ts).
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { review } from "./oss_review";
import * as ossFaq from "./oss_faq";

export const UPSTREAM_REPO = "Igloczek/oss-autopilot";
export const UPSTREAM_BRANCH = "main";
export const UPSTREAM_DIR = "playbook";
export const VENDOR_DIR = ".agent/oss";
export const CONFIG_PATH = ".agent/oss.json";
export const MANIFEST = "VERSION.json";
export const AGENTS_CAP = 6144;
export const ALPHA_CHANNELS = new Set(["ha", "py-asset"]);
export const IGNORED_PARTS = new Set(["__pycache__", "node_modules"]);

// GitHub's closing keywords, in any case, before an issue reference (#N, owner/repo#N or an issue URL).
export const CLOSING =
  /(?<![a-z])(close[sd]?|fix(e[sd])?|resolve[sd]?)(?![a-z])[*_]*(:[*_]*\s*|[*_]*\s+)[*_]*(#\d+|[\w.-]+\/[\w.-]+#\d+|https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+)/i;

export class CheckError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CheckError";
  }
}

export type JsonObject = Record<string, unknown>;

// ---------------------------------------------------------------- hashing

export function blobSha(data: Uint8Array | Buffer): string {
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
  const header = Buffer.from(`blob ${buf.length}\0`, "utf8");
  return createHash("sha1").update(header).update(buf).digest("hex");
}

export function contentHash(entries: Record<string, string>): string {
  const lines = Object.entries(entries)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([path, sha]) => `${sha} ${path}\n`)
    .join("");
  return "sha256:" + createHash("sha256").update(lines, "utf8").digest("hex");
}

function walkFiles(dir: string, out: string[]): void {
  const names = readdirSync(dir).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const name of names) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      walkFiles(full, out);
    } else if (st.isFile()) {
      out.push(full);
    }
  }
}

export function dirEntries(root: string): Record<string, string> {
  const files: string[] = [];
  walkFiles(root, files);
  const entries: Record<string, string> = {};
  for (const file of files) {
    const rel = relative(root, file).split(sep).join(posix.sep);
    const parts = rel.split("/");
    if (parts.some((p) => IGNORED_PARTS.has(p)) || file.endsWith(".pyc")) continue;
    if (rel === MANIFEST) continue;
    entries[rel] = blobSha(readFileSync(file));
  }
  return entries;
}

export function ghJson(args: string[]): unknown {
  const out = spawnSync("gh", args, { encoding: "utf8", timeout: 60_000, maxBuffer: 64 * 1024 * 1024 });
  if (out.error || out.status !== 0) {
    const msg = out.error ? String(out.error) : (out.stderr || out.stdout || `exit ${out.status}`).trim();
    throw new CheckError(`gh ${args.join(" ")} failed: ${msg}`);
  }
  try {
    return JSON.parse(out.stdout);
  } catch (err) {
    throw new CheckError(`gh ${args.join(" ")} returned invalid JSON: ${String(err)}`);
  }
}

export function upstreamState(): { commit: string; hash: string } {
  const ref = ghJson(["api", `repos/${UPSTREAM_REPO}/commits/${UPSTREAM_BRANCH}`]) as { sha: string };
  const commit = ref.sha;
  const tree = ghJson(["api", `repos/${UPSTREAM_REPO}/git/trees/${commit}?recursive=1`]) as {
    truncated?: boolean;
    tree: Array<{ type: string; path: string; sha: string }>;
  };
  if (tree.truncated) {
    throw new CheckError("upstream tree listing was truncated");
  }
  const prefix = `${UPSTREAM_DIR}/`;
  const entries: Record<string, string> = {};
  for (const item of tree.tree) {
    if (item.type === "blob" && item.path.startsWith(prefix)) {
      entries[item.path.slice(prefix.length)] = item.sha;
    }
  }
  if (Object.keys(entries).length === 0) {
    throw new CheckError("upstream has no playbook directory");
  }
  return { commit, hash: contentHash(entries) };
}

// ---------------------------------------------------------------- schema

function isPlainObject(v: unknown): v is JsonObject {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function validate(schema: JsonObject, value: unknown, path = "$"): string[] {
  const errors: string[] = [];
  const expected = schema.type as string | undefined;
  const checks: Record<string, (v: unknown) => boolean> = {
    object: isPlainObject,
    array: Array.isArray,
    string: (v) => typeof v === "string",
    integer: (v) => typeof v === "number" && Number.isInteger(v),
    boolean: (v) => typeof v === "boolean",
  };
  if (expected && checks[expected] && !checks[expected](value)) {
    return [`${path}: expected ${expected}`];
  }
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) {
    errors.push(`${path}: ${JSON.stringify(value)} is not one of ${JSON.stringify(schema.enum)}`);
  }
  if (typeof value === "string") {
    const minLength = typeof schema.minLength === "number" ? schema.minLength : 0;
    if (value.length < minLength) {
      errors.push(`${path}: must not be empty`);
    }
    if (typeof schema.pattern === "string" && !new RegExp(schema.pattern).test(value)) {
      errors.push(`${path}: ${JSON.stringify(value)} does not match ${schema.pattern}`);
    }
  }
  if (Array.isArray(value)) {
    const minItems = typeof schema.minItems === "number" ? schema.minItems : 0;
    if (value.length < minItems) {
      errors.push(`${path}: needs at least ${minItems} items`);
    }
    if (isPlainObject(schema.items)) {
      for (let i = 0; i < value.length; i++) {
        errors.push(...validate(schema.items, value[i], `${path}[${i}]`));
      }
    }
  }
  if (isPlainObject(value)) {
    const props = isPlainObject(schema.properties) ? schema.properties : {};
    if (Array.isArray(schema.required)) {
      for (const key of schema.required as string[]) {
        if (!(key in value)) {
          errors.push(`${path}: missing '${key}'`);
        }
      }
    }
    for (const [key, item] of Object.entries(value)) {
      if (key in props && isPlainObject(props[key])) {
        errors.push(...validate(props[key] as JsonObject, item, `${path}.${key}`));
      } else if (schema.additionalProperties === false) {
        errors.push(`${path}: unknown key '${key}'`);
      }
    }
  }
  return errors;
}

export function checkConfig(config: JsonObject, schema: JsonObject, root: string | null): string[] {
  const errors = validate(schema, config);
  if (errors.length > 0) return errors;
  const channel = String(config.channel);
  const faq = config.faq as JsonObject;
  if (ALPHA_CHANNELS.has(channel) && !("alpha" in config)) {
    errors.push(`$: channel '${channel}' has alphas, so 'alpha' is required`);
  }
  if (!ALPHA_CHANNELS.has(channel) && "alpha" in config) {
    errors.push(`$: channel '${channel}' has no alphas, so 'alpha' must not be set`);
  }
  if (ALPHA_CHANNELS.has(channel) && !("testBuild" in faq)) {
    errors.push(`$.faq: channel '${channel}' has alphas, so 'testBuild' is required`);
  }
  if (!ALPHA_CHANNELS.has(channel) && "testBuild" in faq) {
    errors.push(`$.faq: channel '${channel}' has no test builds, so 'testBuild' must not be set`);
  }
  if (root !== null) {
    const docs = config.docs as Record<string, string>;
    for (const [key, ref] of Object.entries(docs)) {
      const filePart = ref.split("#", 1)[0] ?? "";
      const full = join(root, filePart);
      if (!existsSync(full) || !statSync(full).isFile()) {
        errors.push(`$.docs.${key}: ${ref} does not exist`);
      }
    }
    const release = config.release as Record<string, string>;
    const doc = (release.doc ?? "").split("#", 1)[0] ?? "";
    const fullDoc = join(root, doc);
    if (!existsSync(fullDoc) || !statSync(fullDoc).isFile()) {
      errors.push(`$.release.doc: ${doc} does not exist`);
    }
  }
  return errors;
}

// ---------------------------------------------------------------- project checks

class MissingFileError extends Error {
  readonly filePath: string;
  constructor(filePath: string) {
    super(`${filePath} is missing`);
    this.filePath = filePath;
  }
}

export function loadJson(filePath: string): unknown {
  if (!existsSync(filePath)) {
    throw new MissingFileError(filePath);
  }
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch (err) {
    throw new CheckError(`${filePath}: ${String(err)}`);
  }
}

export interface ProjectCheckResult {
  root: string;
  problems: string[];
  vendored: Record<string, unknown>;
  agentsBytes?: number;
  upstream?: { commit: string; hash: string };
}

export function checkProject(root: string, upstream: boolean): ProjectCheckResult {
  const problems: string[] = [];
  const vendor = join(root, VENDOR_DIR);
  let manifest: JsonObject = {};
  try {
    manifest = loadJson(join(vendor, MANIFEST)) as JsonObject;
  } catch (err) {
    if (err instanceof MissingFileError) {
      problems.push(`${VENDOR_DIR}/${MANIFEST} is missing: the playbook is not vendored`);
    } else {
      throw err;
    }
  }
  const rabbitTemplate = join(vendor, "templates", "coderabbit.yaml");
  const rabbit = join(root, ".coderabbit.yaml");
  if (
    !existsSync(rabbitTemplate) ||
    !existsSync(rabbit) ||
    !statSync(rabbit).isFile() ||
    readFileSync(rabbit, "utf8") !== readFileSync(rabbitTemplate, "utf8")
  )
    problems.push(".coderabbit.yaml missing or stale, sync the playbook");
  const local = existsSync(vendor) && statSync(vendor).isDirectory() ? contentHash(dirEntries(vendor)) : null;
  const result: ProjectCheckResult = {
    root,
    problems,
    vendored: { ...manifest, actualHash: local },
  };
  if (Object.keys(manifest).length > 0 && local !== manifest.hash) {
    problems.push(
      `${VENDOR_DIR} was edited locally: its content hash ${local} is not the vendored ` +
        `${String(manifest.hash)} (${String(manifest.version)}). Never edit it in the project.`,
    );
  }
  try {
    const schema = loadJson(join(vendor, "oss.schema.json")) as JsonObject;
    const config = loadJson(join(root, CONFIG_PATH)) as JsonObject;
    const configErrors = checkConfig(config, schema, root);
    for (const e of configErrors) problems.push(`${CONFIG_PATH} ${e}`);
    if (configErrors.length === 0) {
      const faq = join(root, ossFaq.FAQ_PATH);
      const rendered = ossFaq.render(config, readFileSync(join(vendor, "templates", "FAQ.md"), "utf8"));
      if (!existsSync(faq) || !statSync(faq).isFile() || readFileSync(faq, "utf8") !== rendered) {
        problems.push(`${ossFaq.FAQ_PATH} is missing or stale: run bun ${VENDOR_DIR}/bin/oss_faq.ts`);
      }
    }
  } catch (err) {
    if (err instanceof MissingFileError) {
      problems.push(`${err.filePath} is missing`);
    } else {
      throw err;
    }
  }
  const agents = join(root, "AGENTS.md");
  if (!existsSync(agents) || !statSync(agents).isFile()) {
    problems.push("AGENTS.md is missing");
  } else {
    const raw = readFileSync(agents);
    result.agentsBytes = raw.length;
    if (raw.length > AGENTS_CAP) {
      problems.push(`AGENTS.md is ${raw.length} bytes, over the ${AGENTS_CAP}-byte cap`);
    }
    if (!raw.toString("utf8").includes(VENDOR_DIR)) {
      problems.push(`AGENTS.md does not point to ${VENDOR_DIR}/`);
    }
  }
  if (upstream) {
    const state = upstreamState();
    result.upstream = state;
    if (Object.keys(manifest).length > 0 && state.hash !== manifest.hash) {
      problems.push(
        `${VENDOR_DIR} is behind upstream: vendored ${String(manifest.version)} ` +
          `${String(manifest.hash)}, ${UPSTREAM_REPO}@${state.commit.slice(0, 12)} is ${state.hash}`,
      );
    }
  }
  return result;
}

export interface PrCommit {
  oid?: string;
  messageHeadline?: string;
  messageBody?: string;
}

export interface PrInfo {
  title?: string;
  body?: string;
  commits?: PrCommit[];
  closingIssuesReferences?: Array<{ number: number }>;
}

export function closingProblems(pr: PrInfo, message = ""): string[] {
  const problems: string[] = [];
  const linked = (pr.closingIssuesReferences ?? []).map((i) => `#${i.number}`);
  if (linked.length > 0) {
    problems.push(`GitHub will close ${linked.join(", ")} on merge: unlink it and write \`Refs #N\``);
  }
  const texts: Array<[string, string]> = [
    ["title", pr.title ?? ""],
    ["body", pr.body ?? ""],
    ["squash message", message],
  ];
  if (!message) {
    for (const c of pr.commits ?? []) {
      texts.push([`commit ${(c.oid ?? "").slice(0, 7)}`, `${c.messageHeadline ?? ""}\n${c.messageBody ?? ""}`]);
    }
  }
  for (const [where, text] of texts) {
    const found = CLOSING.exec(text);
    if (found) {
      problems.push(
        `the ${where} says ${JSON.stringify(found[0])}: write \`Refs #N\` (issues close on the reporter's confirmation)`,
      );
    }
  }
  return problems;
}

export function checkPr(root: string, n: number, message: string, deps = { ghJson, review }): string[] {
  const cfg = loadJson(join(root, CONFIG_PATH)) as { repo?: string; maintainer: string };
  if (!cfg.repo) throw new CheckError(`${CONFIG_PATH}: missing repo`);
  const pr = deps.ghJson([
    "pr",
    "view",
    String(n),
    "-R",
    cfg.repo,
    "--json",
    "title,body,commits,closingIssuesReferences,headRefOid",
  ]) as PrInfo & { headRefOid: string };
  const problems = closingProblems(pr, message);
  const result = deps.review({ repo: cfg.repo, maintainer: cfg.maintainer, number: n, head: pr.headRefOid });
  if (result.state !== "ready") problems.push(result.message);
  else console.log(result.message);
  return problems;
}

export function gitRoot(): string {
  const out = spawnSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" });
  if (!out.error && out.status === 0 && out.stdout.trim()) {
    return out.stdout.trim();
  }
  return process.cwd();
}

export function main(argv: string[] = process.argv.slice(2)): number {
  let rootArg: string | undefined;
  let upstream = false;
  let asJson = false;
  let prNum: number | undefined;
  let messageFile: string | undefined;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--root") {
      rootArg = argv[++i];
    } else if (arg === "--upstream") {
      upstream = true;
    } else if (arg === "--json") {
      asJson = true;
    } else if (arg === "--pr") {
      const raw = argv[++i];
      if (!raw || !/^\d+$/.test(raw)) {
        console.error(`oss_check: --pr requires an integer`);
        return 2;
      }
      prNum = Number.parseInt(raw, 10);
    } else if (arg === "--message-file") {
      messageFile = argv[++i];
    } else if (arg === "-h" || arg === "--help") {
      console.log(
        "Usage: bun .agent/oss/bin/oss_check.ts [--root PATH] [--upstream] [--json] | --pr N [--message-file F]",
      );
      return 0;
    } else {
      console.error(`oss_check: unknown argument ${arg}`);
      return 2;
    }
  }

  const root = resolve(rootArg ?? gitRoot());
  if (prNum !== undefined) {
    try {
      const message = messageFile ? readFileSync(messageFile, "utf8") : "";
      const problems = checkPr(root, prNum, message);
      for (const p of problems) console.log(`oss_check: #${prNum}: ${p}`);
      if (problems.length === 0) console.log(`oss_check: #${prNum} closes no issue`);
      return problems.length > 0 ? 1 : 0;
    } catch (err) {
      console.log(`oss_check: could not check #${prNum}: ${err instanceof Error ? err.message : String(err)}`);
      return 2;
    }
  }

  try {
    const result = checkProject(root, upstream);
    if (asJson) {
      console.log(JSON.stringify(result, null, 2));
    } else if (result.problems.length > 0) {
      for (const p of result.problems) console.log(`oss_check: ${p}`);
    } else {
      console.log(`oss_check: ok (${String(result.vendored.version)}, ${String(result.vendored.hash)})`);
    }
    return result.problems.length > 0 ? 1 : 0;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.log(asJson ? JSON.stringify({ error: msg }) : `oss_check: could not check: ${msg}`);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exit(main());
}
