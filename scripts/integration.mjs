// End-to-end check: pack this package, install it with the requested Astro and
// Electron versions into a temporary copy of test/fixture, then
//   1. `astro build` and launch Electron on the built files, and
//   2. `astro dev`, which starts Electron through vite-plugin-electron,
// and assert that every fixture page loads in the Electron window with its
// title, styles (and the files they reference), scripts and the asset URLs
// they use, public assets, astro:assets images, Astro fonts and preload
// script, and that folder links and redirects open their page.
//
//   node scripts/integration.mjs [oldest|newest] [--astro <v>] [--electron <v>] [--keep]
//
// `newest` (the default) uses the astro and electron versions pinned in
// package.json devDependencies; `oldest` uses test/oldest-supported.json.
// --astro/--electron, or ASTRO_VERSION/ELECTRON_VERSION, override either one. On Linux without a display, Electron runs under xvfb-run.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { access, cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

const root = path.resolve(import.meta.dirname, "..");
const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    astro: { type: "string" },
    electron: { type: "string" },
    keep: { type: "boolean", default: false },
  },
});
/** @param {string} file */
const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));
const { devDependencies } = await readJson(path.join(root, "package.json"));
/** @type {Record<string, { astro: string, electron: string }>} */
const supported = {
  oldest: await readJson(path.join(root, "test/oldest-supported.json")),
  newest: { astro: devDependencies.astro, electron: devDependencies.electron },
};
const target = positionals[0] ?? "newest";
const preset = supported[target];
if (!preset) {
  console.error(
    `Unknown target "${target}" (expected ${Object.keys(supported).join(" or ")})`,
  );
  process.exit(2);
}
const astroVersion = args.astro || process.env.ASTRO_VERSION || preset.astro;
const electronVersion =
  args.electron || process.env.ELECTRON_VERSION || preset.electron;
const launchTimeout = Number(process.env.E2E_TIMEOUT_MS || 90_000);

// Astro 7 moves `astro dev` into the background when it detects an AI agent;
// the fixture needs it in the foreground like a developer's terminal.
/** @type {NodeJS.ProcessEnv} */
const childEnv = { ...process.env, ASTRO_TELEMETRY_DISABLED: "1" };
for (const name of ["AI_AGENT", "CLAUDECODE", "CODEX_SANDBOX", "CURSOR_AGENT"])
  delete childEnv[name];

/**
 * Runs a command in its own process group, streaming its output, and resolves
 * with its stdout. On timeout the whole group (xvfb-run, Xvfb, Electron and its
 * helpers, the dev server) is killed.
 * @param {string} command
 * @param {string[]} commandArgs
 * @param {{ cwd: string, timeout?: number }} options
 * @returns {Promise<string>}
 */
function run(command, commandArgs, { cwd, timeout = 10 * 60_000 }) {
  console.log(`$ ${command} ${commandArgs.join(" ")}`);
  return new Promise((resolve, reject) => {
    const child = spawn(command, commandArgs, {
      cwd,
      env: childEnv,
      stdio: ["ignore", "pipe", "inherit"],
      detached: true,
    });
    let stdout = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      process.stdout.write(chunk);
    });
    const killGroup = () => {
      try {
        if (child.pid) process.kill(-child.pid, "SIGKILL");
      } catch {}
    };
    const timer = setTimeout(() => {
      killGroup();
      reject(new Error(`${command} timed out after ${timeout} ms`));
    }, timeout);
    child.on("error", reject);
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      killGroup(); // leftovers such as a dev server Electron did not stop
      if (code === 0) resolve(stdout);
      else
        reject(
          new Error(
            `${command} ${commandArgs.join(" ")} exited with ${signal ?? code}`,
          ),
        );
    });
  });
}

/** @returns {Promise<number>} */
function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() =>
        resolve(typeof address === "object" && address ? address.port : 0),
      );
    });
  });
}

/**
 * Wraps a command in xvfb-run when Electron would have no display.
 * @param {string[]} command
 */
function withDisplay(command) {
  const headless = process.platform === "linux" && !process.env.DISPLAY;
  return headless ? ["xvfb-run", "--auto-servernum", ...command] : command;
}

/**
 * Checks what the fixture's Electron main process reported.
 * @param {string} output
 * @param {"build" | "dev"} mode
 */
function assertPagesLoaded(output, mode) {
  const lines = output.split("\n");
  const errors = lines.filter((line) => line.startsWith("E2E_ERROR"));
  assert.deepEqual(errors, [], `${mode}: Electron reported errors`);
  assert.ok(
    lines.some((line) => line.startsWith(`E2E_DONE ${mode} `)),
    `${mode}: Electron did not finish loading the pages`,
  );
  const pages = Object.fromEntries(
    lines
      .filter((line) => line.startsWith("E2E_PAGE "))
      .map((line) => JSON.parse(line.slice("E2E_PAGE ".length)))
      .map((page) => [page.page, page]),
  );
  const loaded = {
    color: "rgb(1, 2, 3)",
    backgroundLoaded: true,
    scriptRan: "yes",
    imageLoaded: true,
    preload: true,
  };
  assert.deepEqual(
    pages["index.html"],
    {
      page: "index.html",
      title: "astro-electron fixture",
      ...loaded,
      assetImageLoaded: true,
      fontLoaded: true,
      text: "See https://example.com/publications and /public-ish words.",
      // Links that include the build base only work in a build. Folder
      // links open the folder's index.html, which file:// does not serve.
      nestedHref:
        mode === "build"
          ? "./nested/index.html"
          : pages["index.html"]?.nestedHref,
      folderHref: mode === "build" ? "nested/index.html" : "nested/",
      // Asset URLs in client JavaScript: a shared chunk, a web worker and the
      // CSS of a dynamic import.
      scriptAssets: {
        chunkAsset: true,
        chunkImage: true,
        workerAsset: true,
        dynamicLoaded: "rgb(4, 5, 6)",
      },
    },
    `${mode}: index.html`,
  );
  assert.deepEqual(
    pages["nested/index.html"],
    {
      page: "nested/index.html",
      title: "astro-electron nested page",
      ...loaded,
      assetImageLoaded: null,
      fontLoaded: null,
      text: null,
      nestedHref: null,
      folderHref: null,
      // A script small enough to be inlined into the page.
      scriptAssets: { chunkAsset: true, inlineAsset: true, inlineImage: true },
    },
    `${mode}: nested/index.html`,
  );
  // A folder link followed by a click, with and without the ClientRouter,
  // and a redirect page that points at a folder.
  const navigations = lines
    .filter((line) => line.startsWith("E2E_NAVIGATION "))
    .map((line) => JSON.parse(line.slice("E2E_NAVIGATION ".length)));
  assert.equal(navigations.length, 3, `${mode}: navigations`);
  for (const navigation of navigations) {
    assert.equal(
      navigation.reached,
      navigation.title,
      `${mode}: from ${navigation.from}`,
    );
  }
}

const work = await mkdtemp(path.join(tmpdir(), "astro-electron-e2e-"));
try {
  const nodeVersion = execFileSync("node", ["--version"], {
    encoding: "utf8",
    env: childEnv,
  }).trim();
  console.log(
    `${target}: astro@${astroVersion} electron@${electronVersion} node@${nodeVersion} in ${work}`,
  );
  const tarball = execFileSync(
    "npm",
    ["pack", "--silent", "--pack-destination", work],
    { cwd: root, encoding: "utf8" },
  ).trim();
  const app = path.join(work, "app");
  await cp(path.join(root, "test/fixture"), app, { recursive: true });
  await run(
    "npm",
    [
      "install",
      "--no-audit",
      "--no-fund",
      "--no-package-lock",
      `astro-electron@file:../${tarball}`,
      `astro@${astroVersion}`,
      `electron@${electronVersion}`,
    ],
    { cwd: app },
  );

  await run("npx", ["--no-install", "astro", "build"], { cwd: app });
  // vite-plugin-electron writes a placeholder index.html into the project root
  // while a Vite build has no HTML entry and removes it afterwards.
  await assert.rejects(
    access(path.join(app, "index.html")),
    "build: vite-plugin-electron's placeholder index.html was left behind",
  );
  const [command, ...rest] = withDisplay([
    "npx",
    "--no-install",
    "electron",
    "--no-sandbox",
    ".",
  ]);
  assertPagesLoaded(
    await run(command, rest, { cwd: app, timeout: launchTimeout }),
    "build",
  );

  // vite-plugin-electron starts Electron once the dev server listens and
  // stops the dev server when Electron exits.
  const port = String(await freePort());
  const [devCommand, ...devArgs] = withDisplay([
    "npx",
    "--no-install",
    "astro",
    "dev",
    "--port",
    port,
  ]);
  assertPagesLoaded(
    await run(devCommand, devArgs, { cwd: app, timeout: launchTimeout }),
    "dev",
  );

  /** @param {string} name */
  const installed = async (name) =>
    (await readJson(path.join(app, "node_modules", name, "package.json")))
      .version;
  console.log(
    `E2E passed (${target}, Node.js ${nodeVersion}): astro@${await installed("astro")} electron@${await installed("electron")} vite-plugin-electron@${await installed("vite-plugin-electron")}`,
  );
} finally {
  if (args.keep) console.log(`Kept ${work}`);
  else await rm(work, { recursive: true, force: true });
}
