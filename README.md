# astro-electron

Astro-Electron is an integration designed to seamlessly incorporate Electron into Astro projects. It simplifies the process of setting up Electron, providing a streamlined development experience for building cross-platform desktop applications with Astro and Electron.

## Features

- Effortless integration of Electron with Astro projects.
- Customizable Electron configuration with sensible defaults.

## Installation

```bash
npm add astro-electron electron
```

> Electron doesn't really work with anything other than npm or Yarn Classic, so if you're pnpm user, I feel you, but there is not much you can do about it, just say hi to your old friend npm, you are going to spend a lot of time together 😅

## Supported versions

- Astro 7.5.7 or newer
- Electron 43.8.4 or newer
- Node.js 22.23.4 or newer (what Astro requires)

Use the latest patch release of your Electron line. Some newer releases have security advisories that a minimum version can't exclude: Electron 44.0 to 44.9 (fixed in 44.10.0) and 45.0 (fixed in 45.1.0).

### Upgrading to 1.3

1.3 raises the minimum Astro version to 7.5.7, because older releases have known security advisories. The minimum Electron version stays 43.8.4, and nothing else changes. Upgrade both packages together:

```bash
npm install astro@^7.5.7 astro-electron@latest
```

Who is affected:

- Two advisories let untrusted text (from a CMS or an API, for example) run scripts in your pages, both in a built app and in `astro dev`. They need that text in an attribute of an element inside `<noscript>` or `<iframe>` (also in the attributes of `<Code />`), or inside the slot of a React, Preact, Vue, Svelte or Solid component without a `client:*` directive. If your pages do this, rebuild your app and publish it again: upgrading does not change apps you already shipped.
- One lets an Astro action run although your middleware turned the request away by rewriting it with `next()`. Actions don't run in a built app, so this only concerns `astro dev`, in projects that have an on-demand rendered route.

If your project cannot upgrade Astro to 7.5.7 yet, stay on the 1.2 line until it can:

```bash
npm install astro-electron@1.2
```

The advisories still apply there. `npm update @astrojs/runtime @astrojs/internal-helpers` installs the fixes for the first two. For the third, return a response or a redirect from your middleware instead of a rewrite.

### Upgrading to 1.2

1.2 raises the minimum Astro version to 7.5.4, because older releases have known security advisories: one lets a request to a running `astro dev` server run code on your computer, and others can put untrusted data into pages as HTML. The minimum Electron version stays 43.8.4, and nothing else changes. Upgrade both packages together:

```bash
npm install astro@^7.5.4 astro-electron@latest
```

If your pages render data you don't control (a CMS or an API), rebuild your app and publish it again: upgrading does not change apps you already shipped.

If your project cannot upgrade Astro to 7.5.4 yet, stay on the 1.1 line until it can:

```bash
npm install astro-electron@1.1
```

The advisories still apply there. `npm update @astrojs/runtime @astrojs/vite-plugin-astro` installs the fixes for all of them except a middleware bypass in Astro actions, which a built app does not use.

### Upgrading to 1.1

1.1 raises the minimum versions to Astro 7.4.14 and Electron 43.8.4, because older releases have known security advisories. Nothing else changes. If your project cannot upgrade from Electron 42 or from Astro below 7.4.14 yet, stay on the 1.0 line until it can:

```bash
npm install astro-electron@1.0
```

### Upgrading to 1.0

1.0 raises the minimum versions to Astro 7.4.7 and Electron 42.11.16: older releases of both have known security advisories (among them a critical remote code execution in Astro's image optimization before 7.2.8, and a high-severity Electron advisory up to 42.11.15). It also moves to vite-plugin-electron 1.x. Your `astro.config` and `src/electron` files stay the same.

If your project cannot upgrade Astro or Electron yet, stay on the 0.6 line until it can:

```bash
npm install astro-electron@0.6
```

## Setup

Your app won't run in Electron without some additional setup. Follow the steps below to get started.

### Add integration

Modify your `astro.config.js` to include the `astro-electron` integration:

```javascript
import { defineConfig } from "astro/config";
import electron from "astro-electron";

export default defineConfig({
  integrations: [electron()],
});
```

### Define entry point

Modify your `package.json` to include an entrypoint:

```json
{
  "main": "dist-electron/main.js"
}
```

### Update `.gitignore`

Add the `dist-electron` directory to your `.gitignore` file:

```
# Electron
dist-electron/
```

### Create electron scripts

Create the `src/electron` directory and add the required `main.ts` file and the optional `preload.ts` file.

Please note this is just an minimal example, refer to [Electron docs](https://www.electronjs.org/docs/latest) for more information.

```typescript
// src/electron/main.ts
import * as url from "url";
import { app, BrowserWindow } from "electron";

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    title: "Main window",
    webPreferences: {
      preload: url.fileURLToPath(new URL("preload.mjs", import.meta.url)),
    },
  });

  // You can use `process.env.VITE_DEV_SERVER_URL` when the vite command is called `serve`
  if (process.env.VITE_DEV_SERVER_URL) {
    await win.loadURL(process.env.VITE_DEV_SERVER_URL);
    win.webContents.openDevTools();
  } else {
    // Load your file
    await win.loadFile("dist/index.html");
  }
});
```

```typescript
// src/electron/preload.ts
console.log("preload.ts");
```

## Customizing Electron Configuration

`astro-electron` allows for customization of the Electron setup. You can pass specific configuration options to tailor the integration to your project's needs:

```javascript
export default defineConfig({
  integrations: [
    electron({
      main: {
        entry: "src/electron/main.ts", // Path to your Electron main file
        onstart: ({ startup }) => startup(), // Optional startup/reload callback
        vite: {}, // Vite-specific configurations (by default we use the same config as your Astro project)
      },
      preload: {
        input: "src/electron/preload.ts", // Path to your Electron preload file
        onstart: ({ startup }) => startup(), // Optional startup/reload callback
        vite: {}, // Vite-specific configurations (by default we use the same config as your Astro project)
      },
      renderer: {
        // Renderer-specific configurations (if needed)
      },
    }),
  ],
});
```

For more information on the available configuration options, refer to the [vite-plugin-electron docs](https://github.com/electron-vite/vite-plugin-electron).

## Static assets

Your app will most likely need some static assets like fonts, videos etc. (for images you should use `Image` from `astro:assets`)
To make them available in Electron you need to explicitly use a `/public` directory in your paths, unlike in a regular Astro project.

## Astro features in a built app

The built app loads its pages from `dist/` over `file://`, without a server. Everything Astro renders at build time works, including `astro:assets` images (`<Image>`, `<Picture>`, `getImage()`, with Sharp or `@astrojs/image-napi`), Astro fonts, stylesheets and the files they reference, scripts with dynamic `import()`, and content collections (also with Astro 7.5's experimental storage drivers and collection metadata).

Links work as in a site: links to a folder (such as `href="nested/"`) and redirect pages that point at one are rewritten to the folder's `index.html`, because `file://` does not serve it for a directory. This covers `<a>` and `<area>` links and `<meta http-equiv="refresh">` in the built HTML, also with `<ClientRouter />`. With `build.format: "file"` or `"preserve"`, links to a page written as a file (`href="about"` for `about.html`) are rewritten to that file in the same way. Redirects from your Astro config (`redirects`) open their destination in the build output. URLs your scripts build at runtime (`navigate()`, `location.href`) must point at the `index.html` or `.html` file themselves, and so must `Astro.redirect()` in your pages, which also needs the base (`/` in `astro dev`, `/astro-electron` in a build): ``Astro.redirect(`${import.meta.env.BASE_URL.replace(/\/$/, "")}/nested/`)``. Asset URLs imported in client scripts (`?url` imports, images, workers) resolve relative to the script.

Features that need a server at runtime do not work in a built app: on-demand rendered pages, server islands (`server:defer` and `serverIslands.routePrefix`), actions, sessions, and images optimized on request by the `/_image` endpoint. They do work in `astro dev`, which runs a server.

## Building and publishing your Electron app

This integration does not include any building or publishing functionality, it's up to you to choose the best option for your project, but we recommend using [Electron Forge](https://www.electronforge.io/).

## License

`astro-electron` is open-source software licensed under the MIT License.
