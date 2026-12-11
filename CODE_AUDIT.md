# Code Audit

**Scope:** Static review and controller smoke-test coverage for the root game
page. This is not a full gameplay, security, or real-hardware test.

## What is working well

- `index.html` keeps the controller bridge separate from the large GameMaker
  runtime, avoiding a rewrite of the game itself.
- Stick input uses a deadzone and time-based cursor movement; sensitivity is
  clamped and saved with guarded `localStorage` access.
- Disconnect, blur, and hidden-tab paths release held inputs, reducing the risk
  of stuck buttons.
- The bridge distinguishes lob release from RT-triggered bullet passes, and
  X remains the explicit dive input.

## Main issues and fixes

1. **Receiver controls were missing from the visible UI.** The controller
   follow-up now displays X/Y/B/RB badges when View is pressed, lets the player
   drag them, and saves validated canvas-relative positions. RT sends a
   right-mouse-button pulse held across game frames while aiming, then releases
   the throw; RT also works during manual pass aiming. RB is a receiver in pass
   mode and remains handoff outside it. Simulated gamepad checks cover the
   overlay, button-to-target aiming, saved positions, and frame-held right
   clicks; physical-controller testing is still needed.

2. **The bridge depends on private GameMaker symbols.** It wraps `_c11`,
   `_I01`, `_AB1`, and reads `global._d01`. These references now live behind a
   small `GameInputAdapter`; the page shows a compatibility warning if a hook
   is missing, and tests cover missing hooks and the right-stick axis behavior.
   The adapter still depends on the generated runtime's private symbols, so
   rerun the tests after replacing the shipped runtime.

3. **No-controller mode blocks every normal input path.** The page displays a
   controller-required overlay and captures keyboard, mouse, and touch events
   (`index.html`). This enforces a controller-only experience but prevents
   keyboard, mouse, and mobile play. It was left unchanged to preserve the
   current controller-focused behavior; add a fallback only if that product
   decision changes.

4. **There are multiple game entry points and duplicate runtime files.**
   `index.html` loads `html5game/RetroBowl.js`, while `production.html` loads
   `js/main.js`; `fix/game.js` and `fix/game2.html` are byte-for-byte identical.
   GitHub Pages is configured to publish the repository root from `main`, so
   root `index.html` is the deployed site entry point. The README documents
   this and labels the other files as legacy. They were not deleted because
   direct links or other consumers may still use them.

5. **Controller coverage is still incomplete.** A no-dependency Node smoke test
   now covers receiver visibility, RT right-click, RB handoff, X dive versus
   right-stick down, missing-hook warnings, saved badge positions, deadzone
   filtering, D-pad keys, disconnect cleanup, and focus loss. `README.md`
   documents local serving, the test command, controller mappings, and
   generated-runtime limitations. Real hardware remains untested.

## Suggested order

1. Verify receiver targeting and RT bullet throws with a physical Xbox
   controller.
2. Check for direct links or other consumers before deleting or consolidating
   legacy entry points.
3. Revisit keyboard/mouse/touch support only if controller-only behavior is
   no longer the intended experience.

## How to make a full rewrite maintainable

The shipped game is a compiled GameMaker bundle (`html5game/RetroBowl.js`), not
the original project source. `js/main_unpacked.js` is a large generated or
unpacked artifact, not a reliable source of truth. Rewriting those bundles
directly is likely to break the game, and future exports could overwrite the
changes.

The safe first step is to rewrite **our controller bridge** as readable,
well-named code with one small adapter to the game runtime and tests around
that boundary. Keep the existing game bundle untouched while fixing and
verifying controller behavior.

Replacing the **entire game** is a separate project: it needs the original
GameMaker source project and rights to use it, or a new, distinct game built
from scratch. For a new game, build in small vertical slices—input, game
state/rules, play simulation, rendering, then menus/audio/save—and keep the
current page available until each slice is tested. Do not start by editing the
minified bundle.

## Checks performed

- Inline scripts in `index.html` parse successfully.
- `node --check` passes for the shipped JavaScript runtime files.
- `node --test tests/controller-smoke.test.js` passes (6 tests).
- `git diff --check` passes.
- Simulated gamepad checks cover View receiver badges, draggable/persisted
  positions, RT right-click events, RB handoff, X dive versus right-stick down,
  and missing runtime hook warnings.
- No physical Xbox controller session was available for this audit.
