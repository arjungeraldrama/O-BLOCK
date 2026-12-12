# O-BLOCK Retro Bowl

The root `index.html` is the canonical site entry point. It loads the shipped
GameMaker game from `html5game/RetroBowl.js` and adds the Xbox/gamepad controls.
`production.html` and the files under `fix/` are retained legacy artifacts; do
not edit or remove them as part of the active game without confirming the
deployment that uses them.

## Run locally

From the repository root, start a static server:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/` in a browser. Connect a gamepad before playing.
For XREAL One, connect the glasses as a 1920x1080 external display and select
**Enter fullscreen** to hide browser chrome. The game keeps its native 16:9
canvas scaling, and the controller HUD and receiver targets are enlarged on
Full HD displays; no XREAL-specific browser API is required.
For controller regressions, use Node.js 16 or newer:

```sh
node --test tests/*.test.js
```

## Offline play and saves

Open the game online once and wait for **Offline game ready** in the controller
HUD. The service worker preloads the local game runtime, graphics, sounds, and
data files (about 14 MB). After that first download, open the same site again
while offline. Offline caching requires HTTPS, or `localhost` during local
development.

Campaign progress continues to use the game's built-in autosave and browser
save system; the offline cache stores game files separately and does not
replace campaign data. Saves stay in that browser and site origin, so they do
not automatically sync to another device or a different URL. Avoid private
browsing and clearing the site's data if you want to keep progress. Offline
setup notices appear in the page HUD and do not rely on browser push
notifications.

## Controller controls

- **Left stick:** Move the on-screen cursor. **A:** Click/select.
- **LT during an active play:** Send a screen pass at the cursor. Aim near the
  receiver first; the pass is sent as a quick click at that position.
- **View:** Toggle receiver targets. Hold **X**, **Y**, **B**, or **RB** to aim
  at that target; release to lob, or press **RT** while holding to send the
  game's right-click bullet-pass input. RT also maps to right-click while
  manually aiming a pass. The simulated right-click is held across game frames
  so Retro Bowl can detect it. Drag the displayed targets to reposition them;
  positions and stick sensitivity are saved in local storage.
- **RB outside receiver mode:** Hand off. **Right stick:** Run/juke. **X during
  a play:** Dive. Right-stick down is blocked from triggering a dive.
- **D-pad:** Navigate menus. **R3 + left stick:** Scramble.

## Game runtime notes

The customized controller bridge is in the final inline script in `index.html`.
Its `GameInputAdapter` isolates the GameMaker runtime's private input hooks, so
a runtime update can still break those integrations. The original GameMaker
project/source is not present in this repository; `html5game/RetroBowl.js` is a
generated runtime. Keep game logic changes out of that minified bundle and run
the smoke test after changing the controller bridge or replacing the runtime.
