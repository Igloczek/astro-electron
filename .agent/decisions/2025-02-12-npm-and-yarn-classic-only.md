# 2025-02-12: Only npm and Yarn Classic are supported

Decision: the README installs with `npm add astro-electron electron` and says Electron does not really work with anything other than npm or Yarn Classic. pnpm, bun and Yarn Berry are not supported and their install problems are out of scope.

Why: Electron's binary download and layout assumptions fail under those managers (see `support-package-managers.md`); the problem is in Electron, not in this integration, and cannot be fixed here. Earlier READMEs listed pnpm and yarn commands that did not actually work.
