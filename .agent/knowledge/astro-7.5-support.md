# Astro 7.5 support (checked on 7.5.1, Electron 45.7.0)

Astro 7.5 needs no change in the integration. Each feature was exercised in a scratch app in `astro dev` with Electron and in a build loaded over `file://`:

- `@astrojs/image-napi` image service: `<Image>`, `<Picture>`, `getImage()` and Markdown images work in build and dev, like Sharp.
- `experimental.collectionStorageDrivers` (SQLite driver) and `experimental.collectionMetadata`: prerendered pages read the collections at build time; `getCollectionsMetadata()` works in pages. `astro:build:done` gains a `collections` field; the integration only reads `dir` and `assets`, whose shape did not change. `astro:collections:resolved` is a new hook the integration does not need.
- `serverIslands.routePrefix` and portable server output: server only, out of scope (Electron loads a static build).
- Vite stays 8.4 (vite-plugin-electron 1.x needs Vite 6 or newer).
- Astro 7.5 links the styles of modules an island loads with `import()` from the page HTML. Scripts with dynamic `import()` and their CSS load in a built app.

The experimental flags fail config validation on older Astro releases, so they are not in the fixture (it also runs the oldest supported Astro).

Found while checking, not caused by 7.5:

- `url()` inside stylesheets that Astro emits as files kept `/astro-electron/_astro/...` and broke in a built app; fixed by rewriting every `.css` file in the output. The fixture now emits its stylesheet as a file (`build.inlineStylesheets: "never"`) with a background image over Vite's 4 kB inline limit, and also covers `astro:assets` images and Astro fonts.
- Astro bug (seen on 7.5.1, also without this integration): an image used both by `<Image>` and a CSS `url()` is deleted from the output, leaving the CSS reference broken. The fixture uses two different images for that reason.
- JavaScript chunks keep `/astro-electron/` paths (Vite's preload helper and asset URLs imported in client scripts). Dynamic imports still load, because their CSS is linked from the page, but an asset URL imported into a client script points at the filesystem root in a built app.
- Links to directories (`./nested/`) do not open in a built app: `file://` does not serve `index.html` for a directory. Links that end in `index.html` work, also with `<ClientRouter />`.
- In `astro dev`, Vite reloads the page once after optimizing the dependencies it discovered on the first request; the fixture retries a page whose frame was replaced during that reload.
