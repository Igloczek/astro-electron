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
  const image = document.getElementById("public-image");
  if (image && !image.complete) {
    await new Promise((resolve) => {
      image.addEventListener("load", resolve, { once: true });
      image.addEventListener("error", resolve, { once: true });
    });
  }
  return {
    title: document.title,
    color: getComputedStyle(document.getElementById("styled")).color,
    scriptRan: document.body.dataset.scriptRan ?? null,
    imageLoaded: Boolean(image && image.naturalWidth > 0),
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
      if (devServer) {
        await win.loadURL(
          new URL(page.replace(/index\.html$/, ""), devServer).href,
        );
      } else {
        await win.loadFile(path.join(app.getAppPath(), "dist", page));
      }
      const result = await win.webContents.executeJavaScript(inspect);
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
