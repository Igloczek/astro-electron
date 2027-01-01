# Astro 7.5 support (features checked on 7.5.1, Electron 45.7.0; fixture passes on 7.5.8, Electron 45.8.3)

Astro 7.5 needs no change in the integration. Each feature was exercised in a scratch app in `astro dev` with Electron and in a build loaded over `file://`:

- `@astrojs/image-napi` image service: `<Image>`, `<Picture>`, `getImage()` and Markdown images work in build and dev, like Sharp.
- `experimental.collectionStorageDrivers` (SQLite driver) and `experimental.collectionMetadata`: prerendered pages read the collections at build time; `getCollectionsMetadata()` works in pages. `astro:build:done` gains a `collections` field; the integration only reads `dir` and `assets`, whose shape did not change. `astro:collections:resolved` is a new hook the integration does not need.
- `serverIslands.routePrefix` and portable server output: server only, out of scope (Electron loads a static build).
- Vite stays 8.4 (vite-plugin-electron 1.x needs Vite 6 or newer).
- Astro 7.5 links the styles of modules an island loads with `import()` from the page HTML. Scripts with dynamic `import()` and their CSS load in a built app.

The experimental flags fail config validation on older Astro releases, so they are not in the fixture (it also runs the oldest supported Astro).

Found while checking, not caused by 7.5:

- `url()` inside stylesheets that Astro emits as files kept `/astro-electron/_astro/...` and broke in a built app; fixed by rewriting every `.css` file in the output. The fixture now emits its stylesheet as a file (`build.inlineStylesheets: "never"`) with a background image over Vite's 4 kB inline limit, and also covers `astro:assets` images and Astro fonts.
- Astro bug (seen on 7.5.0, 7.5.1, 7.5.3 and 7.5.5, also without this integration): an image used both by `<Image>` and by a CSS `url()` is deleted from the output, leaving the CSS reference broken. Astro deletes an original image "not referenced outside of image processing" and does not count CSS `url()` references. Minimal repro: a page that imports `noise.png` (over 4 kB) for `<Image src={noise} width={4} />` and imports a stylesheet with `background-image: url("./assets/noise.png")`; after `astro build`, `dist/_astro/` holds only the `.webp` and the CSS points at the missing `.png`. No upstream issue reports it (searched 2026-12-12). Related but different: withastro/astro#18820 (identical-content copies deleted, fixed by withastro/astro#18825, merged 2026-12-01) and withastro/astro#18902 (unused images emitted, fixed by withastro/astro#18903 in 7.5.3, which does not fix this one). Not reported upstream by us; the fixture uses two different images.
- JavaScript chunks kept `/astro-electron/` paths (Vite's preload helper, `?url` imports, workers, and the `src` of images imported in client scripts, which Astro writes itself). Fixed after 1.1.0: see `.agent/decisions/2026-12-12-client-asset-urls-relative-to-chunk.md`.
- Links to directories (`./nested/`) did not open in a built app: `file://` does not serve `index.html` for a directory. Fixed after 1.1.0: see `.agent/decisions/2026-12-12-folder-links-to-index-html.md`.
- Extensionless page links with `build.format: "file"`/`"preserve"` (`./about` for `about.html`) and Astro's config `redirects`, whose destination has no build base (`url=/nested`), were dead links in a built app. Fixed after 1.1.2: see `.agent/decisions/2026-12-12-page-links-and-config-redirects.md`.
- In `astro dev`, Vite reloads the page once after optimizing the dependencies it discovered on the first request; the fixture retries a page whose frame was replaced during that reload.
