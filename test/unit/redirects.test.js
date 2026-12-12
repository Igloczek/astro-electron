// Redirects from the Astro config: Astro writes the destination without the
// build base (`url=/nested`), which is the filesystem root under `file://`.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { pathToFileURL } from "node:url";
import { loadIntegration, runBuildDone } from "./helpers.js";

const { electron } = await loadIntegration();
const root = await mkdtemp(path.join(tmpdir(), "astro-electron-redirects-"));
after(() => rm(root, { recursive: true, force: true }));

let counter = 0;

/** The page Astro's `redirectTemplate` writes (with compressHTML). */
const redirectPage = (
  /** @type {string} */ to,
  from = "/astro-electron/old/",
) =>
  `<!doctype html><title>Redirecting to: ${to}</title><meta http-equiv="refresh" content="0;url=${to}"><meta name="robots" content="noindex"><link rel="canonical" href="${to}"><body>\t<a href="${to}">Redirecting from <code>${from}</code> to <code>${to}</code></a></body>`;

/**
 * Writes the output files, reports the routes through
 * `astro:routes:resolved`, runs `astro:build:done` `passes` times and returns
 * a reader.
 * @param {{ files: Record<string, string>, routes: { pattern: string, type: string, file?: string }[], passes?: number, resolved?: boolean }} options
 */
async function build({ files, routes, passes = 1, resolved = true }) {
  const dir = path.join(root, String(counter++));
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(dir, name);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
  }
  /** @type {any} Astro passes complete routes; the hook reads two fields. */
  const integration = electron();
  if (resolved) {
    // Astro calls it again from content sync, with the same routes.
    for (let call = 0; call < 2; call++) {
      await integration.hooks["astro:routes:resolved"]({
        routes: routes.map(({ pattern, type }) => ({ pattern, type })),
      });
    }
  }
  for (let pass = 0; pass < passes; pass++) {
    await runBuildDone(integration, {
      dir: pathToFileURL(dir + "/"),
      assets: new Map(
        routes
          .filter((route) => route.file)
          .map((route) => [
            route.pattern,
            [pathToFileURL(path.join(dir, String(route.file)))],
          ]),
      ),
    });
  }
  return (/** @type {string} */ name) => readFile(path.join(dir, name), "utf8");
}

const pages = {
  "index.html": "",
  "nested/index.html": "",
  "nested/deep/index.html": "",
};
const pageRoutes = [
  { pattern: "/", type: "page", file: "index.html" },
  { pattern: "/nested", type: "page", file: "nested/index.html" },
  { pattern: "/nested/deep", type: "page", file: "nested/deep/index.html" },
];

test("a config redirect opens its destination in the build output", async () => {
  const read = await build({
    files: {
      ...pages,
      "old/index.html": redirectPage("/nested"),
      "r302/index.html": redirectPage("/nested/deep?x=1#top"),
      "home/index.html": redirectPage("/"),
    },
    routes: [
      ...pageRoutes,
      { pattern: "/old", type: "redirect", file: "old/index.html" },
      { pattern: "/r302", type: "redirect", file: "r302/index.html" },
      { pattern: "/home", type: "redirect", file: "home/index.html" },
    ],
  });
  assert.equal(
    await read("old/index.html"),
    `<!doctype html><title>Redirecting to: /nested</title><meta http-equiv="refresh" content="0;url=../nested/index.html"><meta name="robots" content="noindex"><link rel="canonical" href="/nested"><body>\t<a href="../nested/index.html">Redirecting from <code>../old/</code> to <code>/nested</code></a></body>`,
  );
  assert.match(
    await read("r302/index.html"),
    /url=\.\.\/nested\/deep\/index\.html\?x=1#top">.*<a href="\.\.\/nested\/deep\/index\.html\?x=1#top">/,
  );
  assert.match(
    await read("home/index.html"),
    /url=\.\.\/index\.html">.*<a href="\.\.\/index\.html">/,
  );
});

test('build.format "file" and "preserve": a redirect opens the page file', async () => {
  const read = await build({
    files: {
      "about.html": "",
      "blog.html": "",
      "old.html": redirectPage("/about", "./old.html"),
      "a/b.html": redirectPage("/blog/", "../a/b.html"),
    },
    routes: [
      { pattern: "/about", type: "page", file: "about.html" },
      { pattern: "/blog", type: "page", file: "blog.html" },
      { pattern: "/old", type: "redirect", file: "old.html" },
      { pattern: "/a/b", type: "redirect", file: "a/b.html" },
    ],
  });
  assert.match(
    await read("old.html"),
    /url=\.\/about\.html">.*<a href="\.\/about\.html">/,
  );
  // trailingSlash "always" writes the destination with a slash.
  assert.match(
    await read("a/b.html"),
    /url=\.\.\/blog\.html">.*<a href="\.\.\/blog\.html">/,
  );
});

test("redirects that resolve to nothing in the output, or leave the app, are untouched", async () => {
  const files = {
    ...pages,
    "missing/index.html": redirectPage("/missing-page"),
    "ext/index.html": redirectPage("https://example.com/nested"),
    "proto/index.html": redirectPage("//example.com/nested"),
    "amp/index.html": redirectPage("/a&amp;b/"),
    "a&b/index.html": "",
  };
  const read = await build({
    files,
    routes: [
      ...pageRoutes,
      { pattern: "/missing", type: "redirect", file: "missing/index.html" },
      { pattern: "/ext", type: "redirect", file: "ext/index.html" },
      { pattern: "/proto", type: "redirect", file: "proto/index.html" },
      { pattern: "/amp", type: "redirect", file: "amp/index.html" },
    ],
  });
  for (const name of ["missing", "ext", "proto", "amp"]) {
    const file = `${name}/index.html`;
    assert.equal(
      await read(file),
      files[/** @type {keyof typeof files} */ (file)].replace(
        "/astro-electron/old/",
        "../old/",
      ),
      file,
    );
  }
});

test("a query with &amp; is kept, and the target is compared trimmed", async () => {
  const read = await build({
    files: {
      ...pages,
      "old/index.html": `<meta http-equiv="refresh" content="0; url=/nested?a=1&amp;b=2 "><a href="/nested?a=1&amp;b=2">x</a><meta http-equiv="refresh" content="0;url=/nested/deep">`,
    },
    routes: [
      ...pageRoutes,
      { pattern: "/old", type: "redirect", file: "old/index.html" },
    ],
  });
  // Only the first refresh tag is the redirect.
  assert.equal(
    await read("old/index.html"),
    `<meta http-equiv="refresh" content="0; url=../nested/index.html?a=1&amp;b=2 "><a href="../nested/index.html?a=1&amp;b=2">x</a><meta http-equiv="refresh" content="0;url=/nested/deep">`,
  );
});

test("only the redirect target changes, and only in redirect routes", async () => {
  // A custom 3xx.astro page (experimental.redirectPage) with navigation, and
  // a prerendered page that calls Astro.redirect("/nested") (type "page").
  const custom = `<meta http-equiv="refresh" content="0;url=/nested"><nav><a href="/nested">go</a><a href="/nested/deep/">other</a></nav>`;
  const read = await build({
    files: {
      ...pages,
      "old/index.html": custom,
      "page-redirect/index.html": redirectPage("/nested"),
    },
    routes: [
      ...pageRoutes,
      { pattern: "/old", type: "redirect", file: "old/index.html" },
      {
        pattern: "/page-redirect",
        type: "page",
        file: "page-redirect/index.html",
      },
    ],
  });
  assert.equal(
    await read("old/index.html"),
    `<meta http-equiv="refresh" content="0;url=../nested/index.html"><nav><a href="../nested/index.html">go</a><a href="/nested/deep/">other</a></nav>`,
  );
  assert.match(await read("page-redirect/index.html"), /url=\/nested"/);
});

test("without astro:routes:resolved nothing changes, and a second pass is stable", async () => {
  const files = { ...pages, "old/index.html": redirectPage("/nested") };
  const routes = [
    ...pageRoutes,
    { pattern: "/old", type: "redirect", file: "old/index.html" },
  ];
  const untouched = await build({ files, routes, resolved: false });
  assert.match(await untouched("old/index.html"), /url=\/nested"/);
  const twice = await build({ files, routes, passes: 2 });
  assert.match(
    await twice("old/index.html"),
    /url=\.\.\/nested\/index\.html">.*<a href="\.\.\/nested\/index\.html">/,
  );
});
