# Trap: Astro 7 backgrounds astro dev when it detects an AI agent

Astro 7 moves `astro dev` into the background when environment variables such as `AI_AGENT`, `CLAUDECODE`, `CODEX_SANDBOX` or `CURSOR_AGENT` are set. Run from an agent, the fixture's dev step then never sees Electron start in the foreground and times out.

`scripts/integration.mjs` removes those variables from the environment of its child processes (and sets `ASTRO_TELEMETRY_DISABLED=1`), so the fixture behaves as it does in a developer's terminal. Keep that list current when a new agent marker appears.
