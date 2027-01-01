// End-to-end probe: load each built page from disk, report what rendered, quit.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow } from "electron";

const here = path.dirname(fileURLToPath(import.meta.url));
// Each page and the asset URLs its client scripts set on <body data-*>.
const pages = {
  "index.html": ["chunkAsset", "chunkImage", "workerAsset", "dynamicLoaded"],
  "nested/index.html": ["chunkAsset", "inlineAsset", "inlineImage"],
};
// `astro dev` starts Electron with the dev server's URL; a build loads files.
const devServer = process.env.VITE_DEV_SERVER_URL;
// A second build writes single-file pages as page.html ("preserve").
const preserve = process.env.E2E_BUILD_FORMAT === "preserve";
// Links followed by a click (or a redirect) and the title they lead to.
const navigations = [
  {
    from: "index.html",
    click: "folder-link",
    title: "astro-electron nested page",
  },
  {
    from: "transitions/index.html",
    click: "folder-link",
    title: "astro-electron transitions next page",
  },
  { from: "old/index.html", title: "astro-electron nested page" },
  // An extensionless link to a single-file page.
  {
    from: "index.html",
    click: "page-link",
    title: "astro-electron single-file page",
  },
  // Redirects from the Astro config, to a folder and to a single-file page.
  {
    from: preserve ? "moved.html" : "moved/index.html",
    title: "astro-electron nested page",
  },
  {
    from: preserve ? "moved-page.html" : "moved-page/index.html",
    title: "astro-electron single-file page",
  },
];

const fail = (message: string) => {
  console.log(`E2E_ERROR ${message}`);
  app.exit(1);
};

setTimeout(() => fail("timed out"), 30_000).unref();

const inspect = (scriptKeys: string[]) => `(async () => {
  // Client scripts, workers and dynamic imports finish after the load event.
  const keys = ${JSON.stringify(scriptKeys)};
  for (let i = 0; i < 100 && keys.some((key) => !document.body.dataset[key]); i++)
    await new Promise((resolve) => setTimeout(resolve, 50));
  const loadedURL = (url) => {
    if (!url) return null;
    const image = new Image();
    image.src = url;
    return loaded(image);
  };
  const loaded = async (image) => {
    if (!image) return null;
    if (!image.complete) {
      await new Promise((resolve) => {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
      });
    }
    return image.naturalWidth > 0;
  };
  const styled = document.getElementById("styled");
  // url() in a stylesheet resolves against the stylesheet, not the page.
  const background = getComputedStyle(styled).backgroundImage.match(/^url\\("(.*)"\\)$/)?.[1];
  const backgroundImage = new Image();
  if (background) backgroundImage.src = background;
  const fontElement = document.getElementById("font");
  // The first family of the element's font stack is the Astro font.
  const fontFamily = fontElement
    ? getComputedStyle(fontElement).fontFamily.split(",")[0].replace(/["']/g, "").trim()
    : null;
  const fontFaces = [...document.fonts].filter((face) => face.family.replace(/["']/g, "") === fontFamily);
  await Promise.allSettled(fontFaces.map((face) => face.load()));
  return {
    title: document.title,
    color: getComputedStyle(styled).color,
    backgroundLoaded: background ? await loaded(backgroundImage) : false,
    scriptRan: document.body.dataset.scriptRan ?? null,
    imageLoaded: await loaded(document.getElementById("public-image")),
    assetImageLoaded: await loaded(document.getElementById("asset-image")),
    fontLoaded: fontElement ? fontFaces.some((face) => face.status === "loaded") : null,
    preload: window.fixturePreload?.loaded === true,
    text: document.getElementById("text")?.textContent ?? null,
    injected: Object.keys(document.body.dataset).filter((key) => key.startsWith("injected")),
    nestedHref: document.getElementById("nested-link")?.getAttribute("href") ?? null,
    folderHref: document.getElementById("folder-link")?.getAttribute("href") ?? null,
    scriptAssets: Object.fromEntries(
      await Promise.all(
        keys.map(async (key) => [
          key,
          key === "dynamicLoaded"
            ? getComputedStyle(document.getElementById("dynamic")).color
            : await loadedURL(document.body.dataset[key]),
        ]),
      ),
    ),
  };
})()`;

async function run() {
  await app.whenReady();
  const win = new BrowserWindow({
    show: false,
    webPreferences: { preload: path.join(here, "preload.mjs") },
  });
  win.webContents.on("did-fail-load", (_event, code, description, url) =>
    fail(`did-fail-load ${code} ${description} ${url}`),
  );
  win.webContents.on("did-finish-load", () =>
    console.log(`E2E_EVENT did-finish-load ${win.webContents.getURL()}`),
  );

  const load = (page: string) =>
    devServer
      ? win.loadURL(new URL(page.replace(/index\.html$/, ""), devServer).href)
      : win.loadFile(path.join(app.getAppPath(), "dist", page));

  for (const [page, scriptKeys] of Object.entries(pages)) {
    const probe = async () => {
      await load(page);
      return win.webContents.executeJavaScript(inspect(scriptKeys));
    };
    let result;
    try {
      result = await probe();
    } catch (error) {
      // Vite reloads the page once after it optimizes dependencies the
      // dev server discovered on the first request.
      if (!devServer) throw error;
      console.log(`E2E_EVENT retrying ${page} after ${String(error)}`);
      result = await probe();
    }
    console.log(`E2E_PAGE ${JSON.stringify({ page, ...result })}`);
  }
  for (const navigation of navigations) {
    await load(navigation.from);
    if (navigation.click) {
      await win.webContents.executeJavaScript(
        `document.getElementById(${JSON.stringify(navigation.click)}).click()`,
      );
    }
    // A click or a redirect replaces the page (or swaps it, with the
    // ClientRouter) after the load above resolved.
    let title = "";
    for (let i = 0; i < 100 && title !== navigation.title; i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      title = await win.webContents
        .executeJavaScript("document.title")
        .catch(() => "");
    }
    console.log(
      `E2E_NAVIGATION ${JSON.stringify({ ...navigation, reached: title })}`,
    );
  }
  if (devServer) {
    // The stub Astro serves when client code imports an .astro component, for
    // a module ID (taken from the request URL) with quotes and `${}` in it.
    const id = "__vite-browser-external:'\"`${0}.astro";
    const response = await fetch(
      new URL(encodeURI(`/@id/${id}?import`), devServer),
    );
    console.log(
      `E2E_ASTRO_STUB ${JSON.stringify({ id, status: response.status, body: await response.text() })}`,
    );
    // An action the middleware of test/fixture-dev allows only with a user.
    const callAction = async (headers: Record<string, string>) => {
      const result = await fetch(new URL("/_actions/secret", devServer), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: new URL(devServer).origin,
          ...headers,
        },
        body: "{}",
      });
      return result.text();
    };
    console.log(
      `E2E_ACTION ${JSON.stringify({ allowed: await callAction({ "x-fixture-user": "1" }), denied: await callAction({}) })}`,
    );
  }
  console.log(
    `E2E_DONE ${devServer ? "dev" : "build"} electron=${process.versions.electron}`,
  );
  app.exit(0);
}

run().catch((error) => fail(String(error)));
