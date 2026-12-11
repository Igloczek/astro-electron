# Trap: Electron needs a display (xvfb-run)

Electron will not start on Linux without a display server: no window, an immediate exit or a "Missing X server or $DISPLAY" error. Headless hosts and CI run the fixture under `xvfb-run --auto-servernum`; `scripts/integration.mjs` adds it automatically on Linux when `DISPLAY` is unset. Install the `xvfb` package (it provides `xvfb-run`) before running the fixture on such a machine.

On timeout the script kills the whole process group (xvfb-run, Xvfb and Electron), since killing only xvfb-run leaves Xvfb and Electron running.
