import { isUtf8 } from "buffer";
import { realpath as realpathCallback } from "fs";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { promisify } from "util";
import vitePluginElectron from "vite-plugin-electron/simple";

/**
 * @typedef {import("vite-plugin-electron/simple").ElectronSimpleOptions} ElectronSimpleOptions
 * @typedef {import("vite-plugin-electron/simple").PreloadSimpleOptions} PreloadSimpleOptions
 * @typedef {object} AstroElectronOptions
 * @property {Partial<ElectronSimpleOptions["main"]>} [main]
 *   Electron main process: `entry` (default `src/electron/main.ts`),
 *   `onstart` and `vite` (default: the project's Vite config).
 * @property {Partial<PreloadSimpleOptions>} [preload]
 *   Preload scripts: `input` (default `src/electron/preload.ts`), `onstart`
 *   and `vite` (default: the project's Vite config).
 * @property {ElectronSimpleOptions["renderer"]} [renderer]
 *   Options for vite-plugin-electron-renderer, which must then be installed.
 */

/**
 * Only passes `onstart` when one is set: vite-plugin-electron spreads these
 * options over its own defaults (the preload default reloads the renderer
 * instead of restarting Electron), so an explicit `undefined` would replace it.
 * @param {ElectronSimpleOptions["main"]["onstart"]} onstart
 */
const withOnstart = (onstart) => (onstart ? { onstart } : {});

/**
 * Root-relative paths under the build base or `/public`: the prefix must start
 * a path (not follow a host, a directory or a word) and be followed by the end
 * of that path segment, so `https://example.com/publications` and
 * `/public-ish` stay as they are.
 */
const rootRelativePaths =
  /(?<![\w.~/:%-])\/(?:astro-electron|public)(?=[/\\"'`?#)\]}\s,;&<>]|$)/gm;

/**
 * A relative file-system path as a URL path: `/` on every platform (Windows
 * joins with `\\`, which breaks inside JavaScript strings).
 * @param {string} relative
 */
const urlPath = (relative) => relative.split(path.sep).join("/");

/**
 * Not `fs/promises`' native variant, which fails on some Windows drives (RAM
 * disks, for example) where reading and writing files works.
 */
const realpath = promisify(realpathCallback);

/**
 * The stylesheets in a folder and its subfolders, without following links. A
 * recursive `readdir` enters linked folders on some Node.js versions (seen
 * from 26.10), which can lead out of the build output or back into it without
 * end.
 * @param {string} dir
 * @returns {Promise<string[]>}
 */
async function findStylesheets(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const found = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(dir, entry.name);
      if (entry.isDirectory()) return findStylesheets(entryPath);
      return entry.isFile() && entry.name.endsWith(".css") ? [entryPath] : [];
    }),
  );
  return found.flat();
}

/** File types that are text in any encoding. */
const textFile = /\.(?:html?|css|[cm]?js|json|xml|svg|txt)$/i;

/**
 * The encoding to rewrite a build output file in, or `undefined` for binary
 * data (an image, font, PDF or archive from an endpoint), which must stay as
 * it is even when it contains something like `/public/`. Text is valid UTF-8
 * without NUL bytes, whatever its name. A text file type in another encoding
 * is read as Latin-1, which maps every byte to one character and back.
 * @param {string} pathname
 * @param {Buffer} bytes
 * @returns {"utf8" | "latin1" | undefined}
 */
function textEncoding(pathname, bytes) {
  const utf8 = isUtf8(bytes);
  if (textFile.test(pathname)) return utf8 ? "utf8" : "latin1";
  return utf8 && !bytes.includes(0) ? "utf8" : undefined;
}

/** A start tag, with `>` allowed inside quoted attribute values. */
const startTag = (/** @type {string} */ names, flags = "i") =>
  new RegExp(`<(?:${names})(?=[\\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>`, flags);
const linkTags = startTag("a|area|meta", "gi");
const baseTag = startTag("base");
/** One attribute of a start tag: name, then an optional value. */
const attribute = /([^\s"'>/=]+)(?:(\s*=\s*)("[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;
/** The URL in `<meta http-equiv="refresh" content="0;url=...">`. */
const refreshURL = /^(\s*[\d.]*\s*[;,]\s*url\s*=\s*['"]?)([^'"]*)/i;

/**
 * @typedef {object} LinkContext
 * @property {string} pageDir the page's folder
 * @property {string} outDir the build output folder
 * @property {(file: string) => Promise<boolean>} isFile
 * @property {string} [redirectRoot] in the output of a redirect route: the
 *   URL path from the page to the output folder (`.`, `..`, `../..`)
 */

/**
 * Resolves a same-app link to the file it opens in the build output, as
 * `file://` adds neither `index.html` to a folder nor `.html` to a page:
 *
 * - `x` opens the file `x`, else the page `x.html` (build.format "file" or
 *   "preserve"), else the folder's `x/index.html`;
 * - `x/` opens `x/index.html`, else `x.html` (trailingSlash "always" with
 *   pages as files);
 * - `.`, `..`, `./` and `../` open only the folder's index.html.
 *
 * Returns the link pointing at that file, with its query, hash and encoding
 * kept, or `undefined` when it opens nothing in the output or is not a
 * same-app link (other schemes, root-relative paths, anchors).
 * @param {string} href
 * @param {LinkContext} context
 */
async function localLink(href, { pageDir, outDir, isFile }) {
  const value = href.trim();
  const [, link = "", suffix = ""] = /^([^?#]*)(.*)$/s.exec(value) ?? [];
  if (!link || /^[/\\]|^[a-z][a-z\d+.-]*:|[&\\]/i.test(link)) return undefined;
  let decoded;
  try {
    decoded = decodeURIComponent(link);
  } catch {
    return undefined;
  }
  // %2F, %5C and %00 would change the path's meaning.
  if (/%(?:2f|5c|00)/i.test(link)) return undefined;
  const resolved = path.resolve(pageDir, decoded);
  const relative = path.relative(outDir, resolved);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return undefined;

  const slash = link.endsWith("/");
  const name = link.split("/").at(slash ? -2 : -1);
  const named = Boolean(name) && name !== "." && name !== "..";
  const bare = slash ? link.slice(0, -1) : link;
  /** @type {[file: string, link: string][]} */
  const candidates = [];
  if (named && !slash) candidates.push([resolved, link]);
  const page = /** @type {[string, string]} */ ([
    `${resolved}.html`,
    `${bare}.html`,
  ]);
  if (named && !slash) candidates.push(page);
  candidates.push([
    path.join(resolved, "index.html"),
    `${link}${slash ? "" : "/"}index.html`,
  ]);
  if (named && slash) candidates.push(page);

  for (const [file, target] of candidates) {
    if (!(await isFile(file))) continue;
    const start = href.indexOf(value);
    return (
      href.slice(0, start) + target + suffix + href.slice(start + value.length)
    );
  }
  return undefined;
}

/**
 * Rewrites same-app links in the `href` of `<a>` and `<area>` and in
 * `<meta http-equiv="refresh">` redirects so they open a file (see
 * `localLink`). In the output of a redirect route, a root-relative refresh
 * target (Astro's config `redirects` write it without the build base) is
 * resolved from the output folder, and so are links that repeat it. Pages
 * with a `<base>` element resolve links differently and are left alone.
 * @param {string} html
 * @param {LinkContext} context
 */
async function rewriteLinks(html, context) {
  if (baseTag.test(html)) return html;
  const tags = [...html.matchAll(linkTags)].map((match) => ({
    index: match.index,
    tag: match[0],
    target: linkTarget(match[0]),
  }));

  // The first refresh target of a redirect page, trimmed, and its rewrite.
  /** @type {{ from: string, to: string } | undefined} */
  let redirect;
  const refresh = context.redirectRoot
    ? tags.find(({ tag, target }) => target && /^<meta/i.test(tag))?.target
    : undefined;
  const from = refresh?.text.trim();
  if (from && /^\/(?![/\\])/.test(from)) {
    const to = await localLink(`${context.redirectRoot}${from}`, context);
    if (to !== undefined) redirect = { from, to };
  }

  let result = "";
  let last = 0;
  for (const { index, tag, target } of tags) {
    let rewritten = tag;
    if (target) {
      const link =
        redirect && target.text.trim() === redirect.from
          ? target.text.replace(redirect.from, redirect.to)
          : ((await localLink(target.text, context)) ?? target.text);
      rewritten = tag.slice(0, target.start) + link + tag.slice(target.end);
    }
    result += html.slice(last, index) + rewritten;
    last = index + tag.length;
  }
  return result + html.slice(last);
}

const unquote = (/** @type {string} */ raw) =>
  /^["']/.test(raw)
    ? { offset: 1, text: raw.slice(1, -1) }
    : { offset: 0, text: raw };

/**
 * Where a link start tag keeps its URL: the first `href` of `<a>` and
 * `<area>`, or the URL in a `<meta http-equiv="refresh">`.
 * @param {string} tag
 * @returns {{ start: number, end: number, text: string } | undefined}
 */
function linkTarget(tag) {
  const isMeta = /^<meta/i.test(tag);
  const nameEnd = /^<[^\s/>]+/.exec(tag)?.[0].length ?? 0;
  /** @type {Map<string, { start: number, raw: string }>} */
  const values = new Map();
  for (const match of tag.slice(nameEnd, -1).matchAll(attribute)) {
    const name = match[1].toLowerCase();
    if (values.has(name) || match[3] === undefined) continue;
    const start = nameEnd + match.index + match[1].length + match[2].length;
    values.set(name, { start, raw: match[3] });
  }
  if (!isMeta) {
    const href = values.get("href");
    if (!href) return undefined;
    const { offset, text } = unquote(href.raw);
    return {
      start: href.start + offset,
      end: href.start + offset + text.length,
      text,
    };
  }
  const httpEquiv = values.get("http-equiv");
  const content = values.get("content");
  if (
    !httpEquiv ||
    !content ||
    unquote(httpEquiv.raw).text.trim().toLowerCase() !== "refresh"
  ) {
    return undefined;
  }
  const { offset, text } = unquote(content.raw);
  const url = refreshURL.exec(text);
  if (!url) return undefined;
  const start = content.start + offset + url[1].length;
  return { start, end: start + url[2].length, text: url[2] };
}

/**
 * Astro writes the `src` of images imported in scripts itself (build base
 * plus file name), outside Vite's URL handling. In client code, hand its
 * image reference to Rolldown's file URL instead, which Vite resolves through
 * `renderBuiltUrl` like its own assets.
 * @returns {import("vite").Plugin}
 */
function astroImageURLs() {
  const token = /(["'`])__ASTRO_ASSET_IMAGE__([\w$]+)__\1/g;
  return {
    name: "astro-electron:client-image-urls",
    enforce: "post",
    applyToEnvironment: (environment) =>
      environment.config.consumer === "client",
    transform(code) {
      if (!code.includes("__ASTRO_ASSET_IMAGE__")) return null;
      const replaced = code.replace(token, "import.meta.ROLLDOWN_FILE_URL_$2");
      // Generated image metadata modules have no source to map back to.
      return replaced === code ? null : { code: replaced, map: null };
    },
  };
}

/**
 * Client JavaScript is not rewritten after the build, so Vite emits its asset
 * URLs (and the preload helper's) relative to the chunk instead of the base:
 * `new URL("a.png", import.meta.url)`. HTML and CSS keep the base and are
 * rewritten in `astro:build:done`; server and prerender code is untouched.
 * Astro inlines small scripts into the page HTML, where `import.meta.url` is
 * the page, so scripts that resolve URLs from it stay files.
 *
 * Stands aside when the project controls built URLs itself (`assetsPrefix`,
 * which Astro implements with `renderBuiltUrl`, its own `renderBuiltUrl`, or
 * `chunkImportMap`, which Vite does not support together with it). Options
 * set later by other integrations or plugins win by order.
 * @param {import("astro").AstroConfig} config
 * @returns {import("vite").UserConfig | undefined}
 */
function relativeClientURLs(config) {
  const { vite } = config;
  if (
    config.build?.assetsPrefix ||
    vite?.experimental?.renderBuiltUrl ||
    vite?.build?.chunkImportMap
  ) {
    return undefined;
  }
  const projectLimit = vite?.build?.assetsInlineLimit;
  return {
    plugins: [astroImageURLs()],
    experimental: {
      // Also covers `public` files referenced from JS, which pointed at the
      // filesystem root before.
      renderBuiltUrl: (_filename, { hostType, ssr }) =>
        !ssr && hostType === "js" ? { relative: true } : undefined,
    },
    build: {
      assetsInlineLimit: (file, content) => {
        if (
          /\.[cm]?js$/.test(file) &&
          /\bimport\.meta\.url\b/.test(content.toString())
        ) {
          return false;
        }
        if (typeof projectLimit === "function") {
          return projectLimit(file, content);
        }
        if (projectLimit !== undefined) {
          return content.length < projectLimit;
        }
        // Vite's and Astro's default limit.
        return undefined;
      },
    },
  };
}

/**
 * @param {AstroElectronOptions} [integrationConfig]
 * @returns {import("astro").AstroIntegration}
 */
export default (integrationConfig) => {
  // Route patterns of redirects (Astro's config `redirects`), from the last
  // `astro:routes:resolved`, which Astro may call more than once.
  /** @type {Set<string>} */
  let redirectPatterns = new Set();

  return {
    name: "astro-electron",
    hooks: {
      "astro:config:setup": async ({ config, command, updateConfig }) => {
        if (command === "build") {
          updateConfig({
            base: "/astro-electron",
          });
        }

        /** @type {any[]} */
        const plugins = (
          await vitePluginElectron({
            main: {
              entry: integrationConfig?.main?.entry || "src/electron/main.ts",
              ...withOnstart(integrationConfig?.main?.onstart),
              vite: integrationConfig?.main?.vite || config.vite,
            },
            preload: {
              input:
                integrationConfig?.preload?.input || "src/electron/preload.ts",
              ...withOnstart(integrationConfig?.preload?.onstart),
              vite: integrationConfig?.preload?.vite || config.vite,
            },
            renderer: integrationConfig?.renderer || undefined,
          })
        ).flat();

        if (command === "build") {
          const clientURLs = relativeClientURLs(config);
          if (clientURLs) updateConfig({ vite: clientURLs });
        }

        updateConfig({
          vite: {
            // Vite accepts a single prefix string as well as an array.
            envPrefix: ["VITE_", "PUBLIC_"].concat(
              config.vite?.envPrefix ?? [],
            ),
            plugins,
          },
        });
      },
      /** @param {{ routes: { pattern: string, type: string }[] }} options */
      "astro:routes:resolved": ({ routes }) => {
        redirectPatterns = new Set(
          routes
            .filter((route) => route.type === "redirect")
            .map((route) => route.pattern),
        );
      },
      /**
       * `assets` lists each route's output files, keyed by route pattern;
       * Astro leaves out routes without output (server-rendered ones).
       * @param {{ dir: URL, assets: Map<string, URL[]>, logger: import("astro").AstroIntegrationLogger }} options
       */
      "astro:build:done": async ({ dir, assets, logger }) => {
        const distURLs = [...assets.values()].flat();
        const redirectFiles = new Set(
          [...assets]
            .filter(([pattern]) => redirectPatterns.has(pattern))
            .flatMap(([, urls]) => urls.map((url) => url.href)),
        );

        // Stylesheets that Vite emits as files (and any copied from `public`)
        // resolve url() against their own location, not the page's.
        const outDir = fileURLToPath(dir);
        const stylesheets = (await findStylesheets(outDir)).map((file) =>
          pathToFileURL(file),
        );

        // Rewrite each file once (a prerendered endpoint can output a
        // stylesheet too, and links can give a file several paths), and never
        // one that a link places outside the build output.
        const realOutDir = await realpath(outDir);
        const candidates = await Promise.all(
          [...distURLs, ...stylesheets].map(async (url) => {
            const file = fileURLToPath(url);
            return { url, file, real: await realpath(file) };
          }),
        );
        /** @type {Map<string, URL>} */
        const files = new Map();
        for (const { url, file, real } of candidates) {
          const relative = path.relative(realOutDir, real);
          if (
            relative === ".." ||
            relative.startsWith(`..${path.sep}`) ||
            path.isAbsolute(relative)
          ) {
            logger.warn(
              `${file} resolves to a file outside the build output (${real}), so its paths were not rewritten for Electron.`,
            );
            continue;
          }
          // The file's own path wins over a link to it.
          const own = relative === path.relative(outDir, file);
          if (own || !files.has(real)) files.set(real, url);
        }

        /** @type {Map<string, Promise<boolean>>} */
        const fileChecks = new Map();
        const isFile = (/** @type {string} */ file) => {
          let check = fileChecks.get(file);
          if (!check) {
            // stat follows symlinks; containment is checked on the path.
            check = fs.stat(file).then(
              (stats) => stats.isFile(),
              () => false,
            );
            fileChecks.set(file, check);
          }
          return check;
        };

        await Promise.all(
          [...files.values()].map(async (url) => {
            const bytes = await fs.readFile(url);
            const encoding = textEncoding(url.pathname, bytes);
            if (!encoding) return;
            const file = bytes.toString(encoding);
            const pageDir = path.dirname(fileURLToPath(url));
            const root = urlPath(path.relative(pageDir, outDir)) || ".";
            let output = file.replaceAll(rootRelativePaths, root);
            if (url.pathname.endsWith(".html")) {
              output = await rewriteLinks(output, {
                pageDir,
                outDir,
                isFile,
                redirectRoot: redirectFiles.has(url.href) ? root : undefined,
              });
            }

            if (output !== file) await fs.writeFile(url, output, encoding);
          }),
        );
      },
    },
  };
};
