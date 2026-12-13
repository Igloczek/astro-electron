#!/usr/bin/env bun
/**
 * Render the project's docs/FAQ.md from the playbook template and .agent/oss.json.
 *
 * Usage: bun .agent/oss/bin/oss_faq.ts [--root PATH] [--check]
 *
 *   --check  exit 1 if docs/FAQ.md is missing or differs from what would be rendered
 *
 * Replies in issues link the FAQ's anchors instead of spelling out steps, so its section headings
 * (and with them the anchors) are fixed by the template. Built-ins only (zero runtime dependencies).
 */

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as ossCheck from "./oss_check";

export const FAQ_PATH = "docs/FAQ.md";
const HERE = dirname(fileURLToPath(import.meta.url));
export const TEMPLATE = resolve(HERE, "..", "templates", "FAQ.md");
export const ANCHORS = [
  "how-to-update",
  "install-a-test-build",
  "go-back-to-a-previous-version",
  "what-to-attach-to-a-bug-report",
  "how-to-report-a-bug",
  "how-a-fix-reaches-you",
  "ai-agent-replies",
] as const;

export function fill(text: string, config: Record<string, unknown>): string {
  return text.replaceAll("{repo}", String(config.repo)).replaceAll("{package}", String(config.package));
}

export function render(config: Record<string, unknown>, template?: string): string {
  let text = template !== undefined ? template : readFileSync(TEMPLATE, "utf8");
  const channel = String(config.channel);

  text = text.replace(
    /<!-- if channel=([a-z,-]+) -->\n([\s\S]*?)<!-- end -->\n/g,
    (_m, channels: string, body: string) => (channels.split(",").includes(channel) ? body : ""),
  );
  const faq = config.faq as Record<string, unknown>;
  for (const key of ["update", "testBuild", "rollback", "diagnostics"] as const) {
    const val = typeof faq[key] === "string" ? (faq[key] as string) : "";
    text = text.replaceAll(`{faq.${key}}`, fill(val, config).trim());
  }
  const extra = Array.isArray(faq.extra) ? (faq.extra as Array<{ id: string; question: string; answer: string }>) : [];
  text = text.replaceAll("{extra_toc}\n", extra.map((e) => `- [${e.question}](#${e.id})\n`).join(""));
  text = text.replaceAll(
    "{extra}\n",
    extra.map((e) => `\n<a id="${e.id}"></a>\n\n## ${e.question}\n\n${fill(e.answer, config).trim()}\n`).join(""),
  );
  text = fill(text, config);
  const left = [...text.matchAll(/\{(faq\.[a-zA-Z]+|extra\w*)\}/g)].map((m) => m[1]);
  if (left.length > 0) {
    throw new Error(`unfilled placeholders: ${JSON.stringify(left)}`);
  }
  return text.replace(/\n{3,}/g, "\n\n");
}

export function anchors(markdown: string): Set<string> {
  const found = new Set<string>();
  for (const m of markdown.matchAll(/<a id="([^"]+)"/g)) {
    if (m[1]) found.add(m[1]);
  }
  for (const m of markdown.matchAll(/^#{1,6} (.+)$/gm)) {
    const heading = m[1] ?? "";
    const slug = heading
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_\- ]/gu, "")
      .replaceAll(" ", "-");
    found.add(slug);
  }
  return found;
}

export function main(argv: string[] = process.argv.slice(2)): number {
  let rootArg: string | undefined;
  let check = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--root") {
      rootArg = argv[++i];
    } else if (arg === "--check") {
      check = true;
    } else if (arg === "-h" || arg === "--help") {
      console.log("Usage: bun .agent/oss/bin/oss_faq.ts [--root PATH] [--check]");
      return 0;
    } else {
      console.error(`oss_faq: unknown argument ${arg}`);
      return 2;
    }
  }
  const root = resolve(rootArg ?? ossCheck.gitRoot());
  const config = JSON.parse(readFileSync(join(root, ossCheck.CONFIG_PATH), "utf8")) as Record<string, unknown>;
  const text = render(config);
  const target = join(root, FAQ_PATH);
  if (check) {
    if (!existsSync(target) || !statSync(target).isFile() || readFileSync(target, "utf8") !== text) {
      console.log(`oss_faq: ${FAQ_PATH} is missing or stale: run bun ${ossCheck.VENDOR_DIR}/bin/oss_faq.ts`);
      return 1;
    }
    console.log(`oss_faq: ${FAQ_PATH} is current`);
    return 0;
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, text, "utf8");
  console.log(`oss_faq: wrote ${FAQ_PATH}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exit(main());
}
