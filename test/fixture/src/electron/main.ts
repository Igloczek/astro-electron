// End-to-end probe: load each built page from disk, report what rendered, quit.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow } from "electron";

const here = path.dirname(fileURLToPath(import.meta.url));
const pages = ["index.html", "nested/index.html"];
// `astro dev` starts Electron with the dev server's URL; a build loads files.
const devServer = process.env.VITE_DEV_SERVER_URL;

const fail = (message: string) => {
  console.log(`E2E_ERROR ${message}`);
  app.exit(1);
};

setTimeout(() => fail("timed out"), 30_000).unref();

const inspect = `(async () => {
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
    nestedHref: document.getElementById("nested-link")?.getAttribute("href") ?? null,
  };
})()`;

app.whenReady().then(async () => {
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

  try {
    for (const page of pages) {
      const probe = async () => {
        if (devServer) {
          await win.loadURL(
            new URL(page.replace(/index\.html$/, ""), devServer).href,
          );
        } else {
          await win.loadFile(path.join(app.getAppPath(), "dist", page));
        }
        return win.webContents.executeJavaScript(inspect);
      };
      let result;
      try {
        result = await probe();
      } catch (error) {
        // Vite reloads the page once after it optimizes dependencies the
        // dev server discovered on the first request.
        if (!devServer) throw error;
        console.log(`E2E_EVENT retrying ${page} after ${error}`);
        result = await probe();
      }
      console.log(`E2E_PAGE ${JSON.stringify({ page, ...result })}`);
    }
    console.log(
      `E2E_DONE ${devServer ? "dev" : "build"} electron=${process.versions.electron}`,
    );
    app.exit(0);
  } catch (error) {
    fail(String(error));
  }
});
