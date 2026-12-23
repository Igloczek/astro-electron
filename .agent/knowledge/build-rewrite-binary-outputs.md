# The build rewrite must skip binary route outputs

Lesson from the 1.1.4 fix (found 2026-12-23 in our own maintenance round, no issue): `astro:build:done` read every route output in `assets` as UTF-8 and always wrote it back. A prerendered endpoint can return binary data (`src/pages/og.png.ts`, fonts, PDFs, zips), and each byte sequence that is not valid UTF-8 became U+FFFD, so the file was larger and broken, without any error.

How text and binary are told apart now (`textEncoding` in `src/integration.js`):

- valid UTF-8 without a NUL byte is text, whatever its name (extensionless and unknown types were always rewritten, so an extension list alone would have narrowed that);
- a common text type (`.html`, `.css`, `.js`, `.json`, `.xml`, `.svg`, `.txt`) that is not UTF-8, such as an old stylesheet with a Latin-1 comment, is still rewritten, through Latin-1 so its other bytes survive;
- everything else is binary and is not written at all, even when its bytes contain `/public/` or `/astro-electron/`.

Known limits: a binary format whose file happens to be pure UTF-8 text without NUL (for example an ASCII-only PDF) counts as text, and changes only if it contains a matching path. Text that is not UTF-8 and has another extension is left alone, its paths too; before the fix it was corrupted.

Why the suite missed it: every unit-test build was made of strings and compared as UTF-8 strings, and the Electron fixture had pages but no endpoint, so no test put a non-page route output through the hook. The fixture now has a binary endpoint, compared byte for byte in every build, and a text endpoint.
