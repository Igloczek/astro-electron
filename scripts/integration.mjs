// End-to-end check: pack this package, install it with the requested Astro and
// Electron versions into a temporary copy of test/fixture, then
//   1. `astro build` and launch Electron on the built files,
//   2. `astro build` with `build.format: "preserve"` and Electron again, and
//   3. `astro dev`, which starts Electron through vite-plugin-electron,
// and assert that every fixture page loads in the Electron window with its
// title, styles (and the files they reference), scripts and the asset URLs
// they use, public assets, astro:assets images, Astro fonts and preload
// script, and that folder links, page links and redirects open their page.
// Every build's output is also checked statically: each relative link and
// asset reference in its HTML and CSS points at an existing file, and the
// output of a binary endpoint is byte-identical to what the endpoint returned.
// The dev server is also asked for a module ID with quotes in it, which must
// stay data in the module it returns, and for an action its middleware denies,
// which must not run. Actions need an on-demand route, which a static build
// rejects, so test/fixture-dev is added to the fixture for `astro dev`, which runs last.
//
//   node scripts/integration.mjs [oldest|newest] [--astro <v>] [--electron <v>] [--build-only] [--keep]
//
// --build-only runs only the builds and the static checks, without Electron
// (CI uses it on Windows).
// `newest` (the default) uses the astro and electron versions pinned in
// package.json devDependencies; `oldest` uses test/oldest-supported.json.
// --astro/--electron, or ASTRO_VERSION/ELECTRON_VERSION, override either one. On Linux without a display, Electron runs under xvfb-run.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { realpathSync } from "node:fs";
import {
  access,
  cp,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
} from "node:fs/promises";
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
    "build-only": { type: "boolean", default: false },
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
const windows = process.platform === "win32";

/** @type {NodeJS.ProcessEnv} */
const childEnv = { ...process.env, ASTRO_TELEMETRY_DISABLED: "1" };
if (args["build-only"]) childEnv.ELECTRON_SKIP_BINARY_DOWNLOAD = "1";

/**
 * Runs a command in its own process group, streaming its output, and resolves
 * with its stdout. On timeout the whole group (xvfb-run, Xvfb, Electron and its
 * helpers, the dev server) is killed.
 * @param {string} command
 * @param {string[]} commandArgs
 * @param {{ cwd: string, timeout?: number, env?: NodeJS.ProcessEnv }} options
 * @returns {Promise<string>}
 */
function run(command, commandArgs, { cwd, timeout = 10 * 60_000, env = {} }) {
  console.log(`$ ${command} ${commandArgs.join(" ")}`);
  return new Promise((resolve, reject) => {
    const child = spawn(command, commandArgs, {
      cwd,
      env: { ...childEnv, ...env },
      stdio: ["ignore", "pipe", "inherit"],
      // npm and npx are .cmd scripts on Windows, which has no process groups.
      detached: !windows,
      shell: windows,
    });
    let stdout = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      process.stdout.write(chunk);
    });
    const killGroup = () => {
      try {
        if (windows) child.kill("SIGKILL");
        else if (child.pid) process.kill(-child.pid, "SIGKILL");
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
 * @param {"build" | "dev" | "preserve"} mode `preserve` is a build with
 *   `build.format: "preserve"`
 */
function assertPagesLoaded(output, mode) {
  const built = mode !== "dev";
  const lines = output.split("\n");
  const errors = lines.filter((line) => line.startsWith("E2E_ERROR"));
  assert.deepEqual(errors, [], `${mode}: Electron reported errors`);
  assert.ok(
    lines.some((line) =>
      line.startsWith(`E2E_DONE ${built ? "build" : "dev"} `),
    ),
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
    // Markup in an attribute value inside <noscript> that became a live script
    // (GHSA-j5fq-ph8w-w355). Astro 7.5.6 is the first release that requires the
    // fixed @astrojs/runtime and @astrojs/internal-helpers.
    injected: [],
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
      nestedHref: built
        ? "./nested/index.html"
        : pages["index.html"]?.nestedHref,
      folderHref: built ? "nested/index.html" : "nested/",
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
  // Folder and page links followed by a click, with and without the
  // ClientRouter, a redirect page that points at a folder, and redirects
  // from the Astro config.
  const navigations = lines
    .filter((line) => line.startsWith("E2E_NAVIGATION "))
    .map((line) => JSON.parse(line.slice("E2E_NAVIGATION ".length)));
  assert.equal(navigations.length, 6, `${mode}: navigations`);
  for (const navigation of navigations) {
    assert.equal(
      navigation.reached,
      navigation.title,
      `${mode}: from ${navigation.from}`,
    );
  }
}

/**
 * Checks that a module ID from a request cannot change the code of the stub
 * module `astro dev` serves for an `.astro` import in client code
 * (GHSA-jhmh-4879-hhgp). Astro 7.5.4 is the first release that requires the
 * fixed @astrojs/vite-plugin-astro 0.1.9; a fresh install of an older one
 * resolves to it as well, a lockfile can keep the vulnerable one.
 * @param {string} output
 */
async function assertAstroStubEscaped(output) {
  const prefix = "E2E_ASTRO_STUB ";
  const line = output.split("\n").find((entry) => entry.startsWith(prefix));
  assert.ok(line, "dev: the .astro stub module was not requested");
  const { id, status, body } = JSON.parse(line.slice(prefix.length));
  assert.equal(status, 200, `dev: .astro stub module: ${body}`);
  const stub = await import(`data:text/javascript,${encodeURIComponent(body)}`);
  assert.throws(
    stub.default,
    {
      message: `Astro components cannot be used in the browser.\nTried to render "${id}".`,
    },
    `dev: .astro stub module: ${body}`,
  );
}

/**
 * Checks that an action does not run when middleware turns its request away
 * with a `next()` rewrite (GHSA-v2f4-925c-4gpg, fixed in Astro 7.5.7), and
 * that it does run when the middleware lets the request through.
 * @param {string} output
 */
function assertDeniedActionSkipped(output) {
  const prefix = "E2E_ACTION ";
  const line = output.split("\n").find((entry) => entry.startsWith(prefix));
  assert.ok(line, "dev: the action was not requested");
  const { allowed, denied } = JSON.parse(line.slice(prefix.length));
  assert.match(allowed, /the action ran/, "dev: allowed action");
  assert.doesNotMatch(denied, /the action ran/, "dev: denied action");
  assert.match(denied, /astro-electron login page/, "dev: denied action");
}

/**
 * Checks a build output without Electron: every relative URL in an `href`,
 * `src` or `srcset` attribute, the first meta refresh and CSS `url()` points
 * at a file in the output (`file://` serves no index for a folder), and no
 * URL is absolute (root-relative, `file:`, a drive letter; the fixture writes
 * none) or uses `\\`. Web URLs, anchors, query-only values and `data:` are
 * skipped, and so are `<link rel="canonical">` and `rel="alternate"`, which
 * nothing loads.
 * @param {string} dist
 * @param {string} label
 * @param {string[]} pages the HTML files the build must contain
 */
async function assertBuildOutput(dist, label, pages) {
  const entries = await readdir(dist, { recursive: true, withFileTypes: true });
  /** @type {string[]} */
  const problems = [];
  /** @type {Record<string, number>} URLs checked per file */
  const checked = {};
  /** @type {Record<string, string>} the start of each page, for messages */
  const heads = {};
  for (const entry of entries) {
    if (!entry.isFile() || !/\.(html|css)$/.test(entry.name)) continue;
    const file = path.join(entry.parentPath, entry.name);
    const name = path.relative(dist, file).split(path.sep).join("/");
    checked[name] = 0;
    const text = await readFile(file, "utf8");
    heads[name] = text.slice(0, 1500);
    const urls = [...text.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)/g)].map(
      (match) => match[2],
    );
    if (file.endsWith(".html")) {
      for (const [tag] of text.matchAll(/<[a-z][^>]*>/gi)) {
        if (
          /^<link\b/i.test(tag) &&
          /\srel=["']?(canonical|alternate)\b/i.test(tag)
        )
          continue;
        const value = (/** @type {string} */ attribute) =>
          new RegExp(`\\s${attribute}=(["'])(.*?)\\1`, "i").exec(tag)?.[2];
        for (const attribute of ["href", "src"]) {
          const url = value(attribute);
          if (url !== undefined) urls.push(url);
        }
        for (const candidate of value("srcset")?.split(",") ?? [])
          urls.push(candidate.trim().split(/\s+/)[0]);
        if (/\shttp-equiv=["']?refresh/i.test(tag)) {
          const refresh = /^\s*[\d.]+\s*;\s*url=(.*)$/i.exec(
            value("content") ?? "",
          );
          if (refresh) urls.push(refresh[1]);
        }
      }
    }
    for (const raw of urls) {
      const url = raw.trim().replaceAll("&amp;", "&");
      if (
        !url ||
        /^(?:(?:https?|data|mailto|javascript|blob):|[#?]|\/\/)/i.test(url)
      )
        continue;
      checked[name]++;
      const where = `${name}: ${raw}`;
      // Other schemes (file:) and drive letters are absolute paths too.
      if (/^(?:\/|[a-z][a-z\d+.-]*:)/i.test(url) || url.includes("\\")) {
        problems.push(`${where} (not a relative URL)`);
        continue;
      }
      const assetPath = path.resolve(
        path.dirname(file),
        decodeURIComponent(url.replace(/[?#].*$/s, "")),
      );
      const stats = await stat(assetPath).catch(() => undefined);
      if (!stats) problems.push(`${where} (missing)`);
      else if (stats.isDirectory()) problems.push(`${where} (a folder)`);
    }
  }
  assert.deepEqual(problems, [], `${label}: broken URLs in the build output`);
  const counts = JSON.stringify(checked);
  assert.deepEqual(
    Object.keys(checked)
      .filter((name) => name.endsWith(".html"))
      .toSorted(),
    pages.toSorted(),
    `${label}: pages in the build output (URLs checked per file: ${counts})`,
  );
  const total = Object.values(checked).reduce((sum, count) => sum + count, 0);
  // Every page links to or loads something.
  const empty = pages.filter((page) => !checked[page]);
  assert.deepEqual(
    empty,
    [],
    `${label}: pages without URLs (${counts}):\n${empty.map((page) => `${page}:\n${heads[page]}`).join("\n")}`,
  );
  console.log(`${label}: ${total} URLs in the build output resolve: ${counts}`);
}

/**
 * Checks the output of the fixture's endpoints: binary data byte for byte
 * (also where it contains `/public/`), text with its paths rewritten.
 * @param {string} app
 * @param {string} label
 */
async function assertEndpointOutput(app, label) {
  const photo = await readFile(path.join(app, "src/assets/photo.png"));
  const expected = Buffer.concat([
    photo,
    Buffer.from(' "/public/pixel.svg" "/astro-electron/" '),
  ]);
  const actual = await readFile(path.join(app, "dist/endpoint.png"));
  assert.ok(
    actual.equals(expected),
    `${label}: endpoint.png was changed (${expected.length} bytes returned, ${actual.length} in the build output)`,
  );
  assert.deepEqual(
    await readJson(path.join(app, "dist/endpoint.json")),
    { name: "zażółć", image: "./pixel.svg" },
    `${label}: endpoint.json`,
  );
}

// The long path: on Windows runners the temporary folder is an 8.3 short
// path (RUNNER~1), which Vite resolves to the long one, so Astro no longer
// matches a page's stylesheets to it and pages lose their <link> tags.
const work = realpathSync.native(
  await mkdtemp(path.join(tmpdir(), "astro-electron-e2e-")),
);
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
    { cwd: root, encoding: "utf8", shell: windows },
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

  const dist = path.join(app, "dist");
  const build = async (/** @type {string} */ format) => {
    await run("npx", ["--no-install", "astro", "build"], {
      cwd: app,
      env: { FIXTURE_BUILD_FORMAT: format },
    });
    // vite-plugin-electron writes a placeholder index.html into the project
    // root while a Vite build has no HTML entry and removes it afterwards.
    await assert.rejects(
      access(path.join(app, "index.html")),
      "build: vite-plugin-electron's placeholder index.html was left behind",
    );
    // Route outputs: pages written as files with "preserve".
    const page = (/** @type {string} */ name) =>
      format === "preserve" ? `${name}.html` : `${name}/index.html`;
    await assertBuildOutput(dist, `build (${format})`, [
      "index.html",
      "nested/index.html",
      "old/index.html",
      "transitions/index.html",
      "transitions/next/index.html",
      page("page"),
      page("moved"),
      page("moved-page"),
    ]);
    await assertEndpointOutput(app, `build (${format})`);
  };
  const launchBuilt = async (/** @type {"build" | "preserve"} */ mode) => {
    const [command, ...rest] = withDisplay([
      "npx",
      "--no-install",
      "electron",
      "--no-sandbox",
      ".",
    ]);
    assertPagesLoaded(
      await run(command, rest, {
        cwd: app,
        timeout: launchTimeout,
        env: { E2E_BUILD_FORMAT: mode === "build" ? "directory" : "preserve" },
      }),
      mode,
    );
  };

  await build("directory");
  if (!args["build-only"]) {
    await launchBuilt("build");
  }

  // Pages as files (about.html) next to folders with an index.html.
  await rm(dist, { recursive: true, force: true });
  await build("preserve");
  if (!args["build-only"]) {
    await launchBuilt("preserve");

    await cp(path.join(root, "test/fixture-dev"), app, { recursive: true });
    // vite-plugin-electron starts Electron once the dev server listens and
    // stops the dev server when Electron exits.
    const port = String(await freePort());
    const [devCommand, ...devArgs] = withDisplay([
      "npx",
      "--no-install",
      "astro",
      "dev",
      // Astro 7 moves `astro dev` into the background when it detects an AI
      // agent (any of the markers its detector knows); `--ignore-lock` keeps it
      // in the foreground like a developer's terminal, whoever runs the fixture.
      "--ignore-lock",
      "--port",
      port,
    ]);
    const devOutput = await run(devCommand, devArgs, {
      cwd: app,
      timeout: launchTimeout,
    });
    assertPagesLoaded(devOutput, "dev");
    await assertAstroStubEscaped(devOutput);
    assertDeniedActionSkipped(devOutput);
  }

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
