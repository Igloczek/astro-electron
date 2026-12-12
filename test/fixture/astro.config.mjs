import { defineConfig, fontProviders } from "astro/config";
import electron from "astro-electron";

export default defineConfig({
  integrations: [electron()],
  // Emit stylesheets as files, as larger apps do, so the fixture covers the
  // url() references inside them as well as <link> tags.
  // scripts/integration.mjs builds the fixture once more with pages as files
  // ("preserve": about.html next to nested/index.html).
  build: {
    inlineStylesheets: "never",
    format:
      process.env.FIXTURE_BUILD_FORMAT === "preserve"
        ? "preserve"
        : "directory",
  },
  // Astro writes the destination without the build base.
  redirects: {
    "/moved": "/nested",
    "/moved-page": { status: 302, destination: "/page" },
  },
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Fixture",
      cssVariable: "--font-fixture",
      options: {
        variants: [
          { src: ["./src/fonts/fixture.woff2"], weight: 400, style: "normal" },
        ],
      },
    },
  ],
});
