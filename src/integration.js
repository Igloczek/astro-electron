import fs from "fs/promises";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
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
 * Turns a same-app link to a folder in the build output into a link to the
 * folder's index.html, as `file://` serves no index for a directory. Anything
 * else (other schemes, root-relative paths, anchors, a missing folder, a page
 * with the folder's name) is returned unchanged.
 * @param {string} href
 * @param {{ pageDir: string, outDir: string, isFile: (file: string) => Promise<boolean> }} context
 */
async function folderLink(href, { pageDir, outDir, isFile }) {
  const value = href.trim();
  const [, link = "", suffix = ""] = /^([^?#]*)(.*)$/s.exec(value) ?? [];
  if (!link || /^[/\\]|^[a-z][a-z\d+.-]*:|[&\\]/i.test(link)) return href;
  let decoded;
  try {
    decoded = decodeURIComponent(link);
  } catch {
    return href;
  }
  // %2F, %5C and %00 would change the path's meaning.
  if (/%(?:2f|5c|00)/i.test(link)) return href;
  const folder = path.resolve(pageDir, decoded);
  const inside = (/** @type {string} */ file) => {
    const relative = path.relative(outDir, file);
    return !relative.startsWith("..") && !path.isAbsolute(relative);
  };
  if (!inside(folder)) return href;
  const lastSegment = link.split("/").at(-1);
  if (lastSegment && lastSegment !== "." && lastSegment !== "..") {
    // A page with the folder's name (build.format "file" or "preserve") wins.
    if (await isFile(`${folder}.html`)) return href;
  }
  if (!(await isFile(path.join(folder, "index.html")))) return href;
  const start = href.indexOf(value);
  const target = `${link}${link.endsWith("/") ? "" : "/"}index.html${suffix}`;
  return href.slice(0, start) + target + href.slice(start + value.length);
}

/**
 * Rewrites folder links in the `href` of `<a>` and `<area>` and in
 * `<meta http-equiv="refresh">` redirects (Astro's `redirects` and i18n
 * pages). Pages with a `<base>` element resolve links differently and are
 * left alone.
 * @param {string} html
 * @param {Parameters<typeof folderLink>[1]} context
 */
async function rewriteFolderLinks(html, context) {
  if (baseTag.test(html)) return html;
  const tags = [...html.matchAll(linkTags)];
  let result = "";
  let last = 0;
  for (const tag of tags) {
    result += html.slice(last, tag.index) + (await rewriteTag(tag[0], context));
    last = tag.index + tag[0].length;
  }
  return result + html.slice(last);
}

/**
 * @param {string} tag
 * @param {Parameters<typeof folderLink>[1]} context
 */
async function rewriteTag(tag, context) {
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
  const unquote = (/** @type {string} */ raw) =>
    /^["']/.test(raw)
      ? { offset: 1, text: raw.slice(1, -1) }
      : { offset: 0, text: raw };
  /** @type {{ start: number, end: number, text: string } | undefined} */
  let target;
  if (!isMeta) {
    const href = values.get("href");
    if (href) {
      const { offset, text } = unquote(href.raw);
      target = {
        start: href.start + offset,
        end: href.start + offset + text.length,
        text,
      };
    }
  } else {
    const httpEquiv = values.get("http-equiv");
    const content = values.get("content");
    if (
      httpEquiv &&
      content &&
      unquote(httpEquiv.raw).text.trim().toLowerCase() === "refresh"
    ) {
      const { offset, text } = unquote(content.raw);
      const url = refreshURL.exec(text);
      if (url) {
        const start = content.start + offset + url[1].length;
        target = { start, end: start + url[2].length, text: url[2] };
      }
    }
  }
  if (!target) return tag;
  const rewritten = await folderLink(target.text, context);
  return tag.slice(0, target.start) + rewritten + tag.slice(target.end);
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
          return content.length < Number(projectLimit);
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
      /**
       * Astro 5 and newer list each route's output files in `assets`; Astro 4
       * only passes `routes`, which Astro 6 removed.
       * @param {{ dir: URL, assets?: Map<string, URL[]>, routes?: { distURL?: URL | URL[] }[] }} options
       */
      "astro:build:done": async ({ dir, assets, routes }) => {
        // Server-rendered routes have no output file.
        const distURLs = (
          assets
            ? [...assets.values()].flat()
            : (routes ?? []).flatMap((route) => route?.distURL)
        ).filter((url) => url !== undefined);

        // Stylesheets that Vite emits as files (and any copied from `public`)
        // resolve url() against their own location, not the page's.
        const stylesheets = (
          await fs.readdir(dir, { recursive: true, withFileTypes: true })
        )
          .filter((entry) => entry.isFile() && entry.name.endsWith(".css"))
          .map((entry) =>
            pathToFileURL(path.join(entry.parentPath, entry.name)),
          );
        // A prerendered endpoint can output a stylesheet too: rewrite it once.
        const files = new Map(
          [...distURLs, ...stylesheets].map((url) => [url.href, url]),
        );

        const outDir = fileURLToPath(dir);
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
            const file = await fs.readFile(url, "utf-8");
            const localDir = path.dirname(url.pathname);
            const relativePath = path.relative(localDir, dir.pathname);
            let output = file.replaceAll(
              rootRelativePaths,
              relativePath || ".",
            );
            if (url.pathname.endsWith(".html")) {
              output = await rewriteFolderLinks(output, {
                pageDir: path.dirname(fileURLToPath(url)),
                outDir,
                isFile,
              });
            }

            await fs.writeFile(url, output);
          }),
        );
      },
    },
  };
};
