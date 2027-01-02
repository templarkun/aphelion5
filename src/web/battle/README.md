# Gameplay effects in 3D and particles

What units, Bays, Orders and Modules do on the Field (designer 2026-12-25). Looks only: no rule reads anything here.

- `stage.ts` one see-through WebGL2 canvas over the whole page (`canvas.battle-fx`), shown only while something plays.
  `bit()` draws one soft particle (kinds: glow, streak, smoke, fire, ring, beam, bolt, dome, ...), `slab()` a tile as
  a solid plate, whole or broken into pieces, with the tile's own picture on it. `loose()` lets something linger.
- `fx.ts` parts every effect is made of: `blast`, `sparks`, `motes`, `smoke`, `shrapnel`, `gather`, `shove` ...
- `scene.ts` `scene(env, s, tail, draw)`: one effect as a step of the Field's player. **The game waits only `s`
  seconds** (well under one); smoke and embers go on for `tail` more while the next thing already happens. Tapped
  away: nothing lingers.
- `units.ts` triggers (Reveal, Alert, wake, drain, Fuse tokens, fizzle). `acts.ts` interactions (move, walk, teleport,
  swap, turn, tokens, uncover, hit, destroyed, Wreck). `shots.ts` attacks: `FLIGHT` seconds until each weapon lands;
  the hit (`hitScene`, `shot: true`) starts that same moment. Which source has which weapon: `../weapons.ts`.
- `phase.ts` the great turns: an Overload begins and ends. `exposure.ts` Exposure (9.3 step 2), one for each
  End the Overload button (the two are one choice, features.ts `endButton`). `house.ts` what happens
  round the board: energy flights (`comet`), Heat, the Meltdown, the Flagship struck and overhauled, the Allied Drop,
  Upgrade points; over panels it uses `loose(…, keep)`, which a tap does not end.
- Without a Field to draw with (the Upgrade sheet, a Field at rest) the stage draws by itself while something lingers
  (`pump`).
- Not on this stage: `../phaseSky.ts` (the space round the board while an Overload lasts, a coarse canvas under the Field,
  darkest beside the tiles) and `../glows.ts` (the soft light on sectors that can be chosen: small sprites in the Field).
- `demos.ts` a made-up board per effect, for the Animations gallery and the tests. `EffectPreview.tsx` plays them.

- `endBurst.ts` the splash of each End the Overload look (`endSplash`; the button itself: `../endButtonGl.ts`). It answers
  in how many seconds the Overload ends; `EndOverload.tsx` waits for that.
- `../auras.ts` lights that belong to a tile for as long as something lasts (the Barrier, most ready looks): one small
  mesh each in the Field's own layers, so they move and lean with the board; `paintAura` draws one for a preview.

**Places** come from `env.at(sector)`, asked every frame: page px, the tile's size there and how much the board leans
(`f`), so an effect is right on a tilted board too. Look at every new effect also with
`aphelion5.features` = `{"tilt":"strong","plateHeight":"stack"}`.

**First versions** (`../weapons.ts`, `../eventFx.ts`, `../revealFx.ts`) play where there is no fast graphics card, with
"Intro and outro films" on Light, when the stage fails, and in the gallery ("Show the first version").

**A new effect:** a function that returns `scene(...)`, a case in `stepsFor` (FieldView.tsx), a demo in `demos.ts`, a line
in `tests/unit/battle.test.ts`, then `npm run build:gallery -- fx-<id>`.

Test switches: `localStorage aphelion5.softgl` "1" (draws without a graphics card), `window.__fxClock` (ms: the clock
moved by hand). Checks: `tests/unit/battle.test.ts`, `scripts/ui-effects.mjs` (group `effects`).
