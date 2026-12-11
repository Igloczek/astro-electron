# Pending: moving to vite-plugin-electron 1.x

Status (2026-12-11): **not decided.** Dependabot PR #13 (`vite-plugin-electron` 0.29.1 → 1.2.0) is held open for the maintainer. The package stays on `^0.29.0`.

Why it is not a drop-in:

- vite-plugin-electron 1.1.2 added `vite` as a peer dependency requiring Vite 6 or newer. Astro 4 ships Vite 5, so 1.x drops Astro 4, which `astro >=4.0.0` still promises. That is a range narrowing (maintainer decision).
- With npm, the Vite peer that does not match Astro's own Vite is installed as a second, nested Vite. Two Vite copies in one build is a known source of odd plugin and config mismatches.
- 1.1.0 renamed options (`notBundle` dropped, `bundleDeps` added); since options are forwarded as they are, that would change what users can pass.

It is naturally tied to the floor decision in `pending-floor-raise.md`: if the Astro floor moves past 4, the Vite 6 requirement stops mattering.
