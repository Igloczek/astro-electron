import { defineConfig, fontProviders } from "astro/config";
import electron from "astro-electron";

export default defineConfig({
  integrations: [electron()],
  // Emit stylesheets as files, as larger apps do, so the fixture covers the
  // url() references inside them as well as <link> tags.
  build: { inlineStylesheets: "never" },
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
