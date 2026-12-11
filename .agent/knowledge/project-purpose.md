# Why astro-electron exists and who uses it

astro-electron lets someone who already builds a site with Astro ship it as an Electron desktop app without learning a separate Electron build setup. It started in January 2024 (0.1.0) as the maintainer's own wiring of `vite-plugin-electron` into an Astro app and was published so others could reuse it.

Users are Astro developers making small-to-medium desktop apps from a static Astro site. They usually package with Electron Forge or electron-builder themselves; the integration only covers `astro dev` and `astro build`.

The package is listed in the Astro integrations library under Utilities (keywords `tooling`, `electron`, `desktop`, added in 0.6.1, PR #11). A community starter template based on it exists ([kuworking/electron-astro-vite-plugin-electron](https://github.com/kuworking/electron-astro-vite-plugin-electron), mentioned in issue #1).

Traffic is low: as of 2026-12-11 there was one issue ever filed (#1) and two outside pull requests (#2, #3, README fixes).
