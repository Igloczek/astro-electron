# Trap: Astro 7 backgrounds astro dev when it detects an AI agent

Astro 7 moves `astro dev` into the background when its detector (`am-i-vibing`) finds an AI agent marker in the environment: `AI_AGENT`, `AGENT`, `CLAUDECODE`, `CODEX_SANDBOX`, `CODEX_THREAD_ID`, `CURSOR_AGENT`, `OPENCODE`, `GEMINI_CLI`, `AMP_CURRENT_THREAD_ID` and about a dozen more. Run from an agent, the fixture's dev step then never sees Electron start in the foreground and times out.

`scripts/integration.mjs` runs `astro dev --ignore-lock`. From Astro 7.4.14 on, agent-inferred backgrounding yields to `--ignore-lock` (withastro/astro#17903), so the fixture stays in the foreground whichever agent runs it, and no deny-list of agent variables is needed. Detection still switches Astro's own log output to JSON, which the fixture does not read. Child processes also get `ASTRO_TELEMETRY_DISABLED=1`.
