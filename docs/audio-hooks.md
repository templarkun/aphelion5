# Audio: format, names and the first 20 sounds

Plan for the designer, 2026-11-22. This file says which sounds to make, how long each may be, and what to call the files so each one goes to its place without questions.

**Status (2026-11-22, evening):** batch 1 is in the game (58 files, 19 of the 20 names). Missing: `sfx-energy` (moved to batch 2). Upload your files to `art/` on the branch, any MP3 or WAV: `npm run build:audio` makes small copies in `art/audio/` (one channel, 96 kbps, silence cut from both ends), and only those go into the game. Volumes: Menu (in the game) and System options (Command Deck) > Sound: Sound effects, Ambient sound, Music.

## Format

- **Send MP3.** Mono, 44.1 kHz, about 96 kbps for short effects (128 kbps stereo only for music, later).
- **Not WAV.** A WAV is about 10 times bigger than the same MP3. The game is one HTML file, and every sound is packed inside it as text, which adds another third to its size. Twenty short MP3s come to about 0.3 to 0.5 MB in the file; the same as WAV would be 4 to 6 MB and slow to open on a phone.
- **Not OGG.** Older iPhones and iPads do not play it. MP3 plays everywhere (iOS Safari, Android, PC).
- Speed during play is the same for any format: each sound is unpacked once when the game starts, then plays instantly.
- **No silence at the start** of a sound that must match an animation. Trim it, so the sound begins on its first moment.
- If you only have WAV, send WAV: I can convert it here.

How it gets into the game (for the record): your uploads stay in `art/` as the masters; `npm run build:audio` writes the small copies to `art/audio/`; the build puts those beside the page as files of their own (`dist-artifact/audio/`; publishing steps in CLAUDE.md, "Sound files beside the page"), and the game fetches them as it opens and unpacks them with the browser's Web Audio on the first tap (phones only allow sound after a tap). Code: `src/web/sound.ts` (player, volumes), hooks in `FieldView.tsx`, `EndOverload.tsx`, `App.tsx` (taps, pop-ups) and `briefing/soundHooks.ts`.

## File names

`sfx-<name>.mp3`, using the names in the table below exactly, in lower case.

- Several versions of one sound, played at random so it does not get repetitive: `sfx-<name>-2.mp3`, `sfx-<name>-3.mp3`.
- A replacement: send it with the same name; the new one wins.

## The first 20

"Fixed" means the sound must fit the animation's length (in seconds, measured from the game's code). "Free" means any length the AI chooses is fine; keep it short anyway.

Common style for every prompt (add it to each): *sci-fi tactical board game, clean and punchy, no music, no voice, mono.*

| # | File name | When it plays | Length | Prompt |
|---|---|---|---|---|
| 1 | `sfx-tap` | You choose an answer, a unit, a sector or a button | Fixed, 0.1 s | A short soft digital click, like a premium touchscreen button, crisp with a tiny high blip. |
| 2 | `sfx-back` | Back, cancel, or a pop-up closes | Fixed, 0.15 s | A short soft descending digital click, slightly lower and duller than a confirm click. |
| 3 | `sfx-popup` | A card or pop-up opens (unit info, choices, Ally card) | Free, about 0.3 s | A quick airy holographic panel opening: a soft rising shimmer with a light glassy tick at the end. |
| 4 | `sfx-move` | A unit slides one sector (repeats per sector on longer moves) | Fixed, 0.35 s | A short smooth servo glide of a heavy metal piece sliding across a table-sized hex board, soft whoosh with a faint mechanical hum. |
| 5 | `sfx-mecha-land` | A Mecha stops after moving and dust puffs from under it | Fixed, 1.1 s | A heavy mech robot foot settling onto dusty ground: a short low thud at the very start, then a soft gritty hiss of dust spreading and fading out. |
| 6 | `sfx-reveal` | A Dark sector's tile flips face up | Fixed, 0.45 s | A quick card-flip of a thick metal tile, a sharp flip swish ending on a bright digital "ping" as the hidden unit appears. |
| 7 | `sfx-reveal-omega` | A big unit (Omega) is revealed: charge, then flip | Fixed, 1.4 s | An ominous power build-up: low rising electrical charge for the first 0.6 s, then a heavy metallic flip and a deep menacing boom-chime that rings out. |
| 8 | `sfx-laser` | A Bay or Order fires its laser at a unit | Fixed, 0.38 s | A thin bright sci-fi laser beam shot, very fast attack, a sizzling high tone that cuts off cleanly. |
| 9 | `sfx-hit` | A hit lands and Damage is placed on a unit | Free, about 0.3 s | A sharp armour impact: a metallic crunch with a small spark crackle, punchy and short. |
| 10 | `sfx-shield-block` | A hit is taken by a Shield, or stopped by a Barrier | Free, about 0.3 s | An energy shield absorbing a hit: a bright glassy "thwum" with a quick electric ripple, no crunch. |
| 11 | `sfx-destroyed` | A unit is destroyed and bursts into pieces | Fixed, 0.7 s | A compact sci-fi explosion of a small war machine: punchy blast at the start, metal fragments scattering, short tail. Not a big cinematic boom. |
| 12 | `sfx-mecha-attack` | A Mecha charges at a target and bursts there | Fixed, 0.76 s (impact at 0.34 s) | A heavy mech lunging forward: a short rising servo-and-thruster charge for 0.34 s, then a hard metal ramming impact that rattles out. |
| 13 | `sfx-flagship-hit` | Your Flagship takes damage and the screen shakes | Fixed, 0.55 s | A big starship hull being struck: a deep booming metallic impact with a shuddering low rumble, felt more than heard. |
| 14 | `sfx-energy` | One energy goes onto a Module | Free, about 0.25 s | A small energy cell snapping into a socket: a bright soft electric zap with a click, satisfying and light. |
| 15 | `sfx-shield-up` | A Shield or Bio-shield forms round a unit, or Damage is repaired | Fixed, 0.26 s | A quick rising energy shimmer as a hexagonal force bubble forms, soft and bright. |
| 16 | `sfx-overload-start` | Overload begins: the Field tints red and a ripple crosses it | Fixed, 0.8 s | A reactor going into overload: a deep alarm-like power surge swelling from the centre outward, red-alert energy hum, tense. |
| 17 | `sfx-end-button` | You press the Overload End button and it bursts into sparks and a shock ring | Fixed, 0.38 s | A small sun-like energy orb popping: a bright crackling spark burst with a quick airy shock-ring whoomp. |
| 18 | `sfx-overload-end` | Overload ends: the ripple runs back in and the red fades | Fixed, 0.8 s | A reactor powering down safely: a falling energy sweep that pulls inward and settles into a calm low hum, relief. |
| 19 | `sfx-ally-drop` | Allied Drop: the Ally's Mecha falls onto its sector | Fixed, 1.5 s (landing at 0.5 s) | A mech dropped from orbit: a fast descending whistle for 0.5 s, a heavy ground-shaking landing slam, then rolling dust and debris settling for one second. |
| 20 | `sfx-mission-complete` | MISSION COMPLETE slams onto the screen | Free, about 2 s | A triumphant sci-fi victory sting: a big bright impact chord with a shimmering rising tail, heroic but short. |

Fixed lengths come from the code at Round 29 (moves 0.35 s per sector in `FieldView.tsx`; landing dust 1.1 s and Allied Drop 1.5 s in `eventFx.ts`; reveal flip 0.45 s; Overload ripple 0.8 s; End button burst 0.38 s in `EndOverload.tsx`; laser 0.38 s in `weapons.ts`; destroy burst 0.7 s; Mecha attack 0.76 s; Flagship shake 0.55 s; Shield bubble 0.26 s). If an animation's timing changes later, the sound still plays from its start; a small mismatch is fine.

### Where batch 1 plays (as built)

- `tap`: any button in the game screen, and select / confirm on the Command Deck. `back`: Back on the Command Deck. `popup`: a unit's or sector's pop-up, and information cards on the Command Deck.
- `move`: a slide (once per move or walk, also a swap; not a teleport). `mecha-land`: a Mecha landing after a move. `mecha-attack`: a Mecha's charge.
- `reveal`: every flip; `reveal-omega`: an Omega's. Your `reveal-omega` files had 6 to 8 s of silence after 1.5 s of sound: the silence is cut.
- `laser`: every shot of a Bay, Order or Module (missiles and rail slugs too, until batch 2's own sounds). Units' own shots are still silent.
- `hit` / `shield-block` (all of the hit taken by Shields, or a Barrier): each hit. Many at once (an Order on every unit): at most three, a little quieter.
- `destroyed`: each unit destroyed (a Wreck: quieter). `flagship-hit`: when the Flagship panel shakes. `shield-up`: Shield, Bio-shield, repair.
- `overload-start`, `overload-end`, `end-button` (on the press), `ally-drop`, `mission-complete` (when the banner slams, every win).

## Batch 2 (designer 2026-11-22)

Same rules as batch 1: names exactly as below, `-2`, `-3` for versions, trim silence at the start of timed ones. Add the common style to each prompt.

| # | File name | When it plays | Length | Prompt |
|---|---|---|---|---|
| 1 | `sfx-energy` | One energy token flies onto a Module (from batch 1) | Fixed, 0.4 s (lands at the end) | A small energy cell whooshing a short way and snapping into a socket: a quick airy zip that ends in a bright soft electric click. |
| 2 | `sfx-missile` | An Order fires its missile | Fixed, 0.56 s (impact at 0.35 s) | A small guided micro-missile launch: a sharp ignition hiss and a short rising rocket whoosh, ending abruptly (the impact is a separate sound). |
| 3 | `sfx-rail` | A Bay (other than V1's first) fires its rail slug | Fixed, 0.42 s (impact at 0.21 s) | A compact railgun shot: an electric capacitor snap and a hard supersonic crack, metallic and dry. |
| 4 | `sfx-unit-shot` | A unit's own attack fires (Sentinel plasma, Sleeper needle, Gyro disc...) | Fixed, 0.45 s | An alien machine firing a short energy bolt: a buzzing, slightly organic electric zap with a hostile tone, short. |
| 5 | `sfx-teleport` | A unit teleports | Fixed, 0.4 s | A quick sci-fi teleport: a shimmering upward sweep that collapses into a soft pop as the unit reappears. |
| 6 | `sfx-wreck` | A Mecha (or Omega) is destroyed but stays as a Wreck, smoke rising | Fixed, 0.5 s | A heavy machine shutting down broken: a short metallic crunch and groan, a hiss of escaping steam, a dying power-down whine. |
| 7 | `sfx-boost` | A unit gets a Boost (gold light, +1) | Fixed, 0.45 s | A bright power-up: a quick rising golden chime with a warm electric swell, positive and punchy. |
| 8 | `sfx-barrier` | A Barrier force field drops onto a unit | Fixed, 0.32 s | A force field snapping into place: a low resonant electric hum that clicks on with a glassy shimmer. |
| 9 | `sfx-fuse` | A Fuse token goes off on a unit | Fixed, 0.56 s | A small time-fuse charge going off: a fizzing spark crackle for a moment, then a sharp compact detonation. |
| 10 | `sfx-sleeper-wake` | A Sleeper wakes, or its Alert is resolved | Fixed, 0.75 s | Something dormant and alien waking: a low breathing electrical hum that swells, with a faint eerie rising tone. |
| 11 | `sfx-gyro-drain` | A Gyro is drained of its energy | Fixed, 0.95 s | A spinning gyroscope power core being drained: a whirring spin that winds down in pitch while energy is sucked away with a soft vacuum whoosh. |
| 12 | `sfx-fizzle` | An Alert goes off but does nothing (weak sparks, grey smoke) | Fixed, 0.9 s | A misfire: a few weak sputtering electric sparks, a tiny failing whine and a soft puff of smoke. Slightly comic but not silly. |
| 13 | `sfx-heat` | Heat tokens gained or paid back | Free, about 0.4 s | A short hot pulse: a soft flame-like whoomp with a metallic tick, like heat venting from a reactor. |
| 14 | `sfx-meltdown` | Meltdown: no Heat token left, the card appears | Free, about 1.5 s | A reactor meltdown warning: a deep distorted alarm blare with a groaning metal overload and a rumbling surge. |
| 15 | `sfx-overhaul` | Overhaul: repair sparks run over the Flagship panel | Fixed, 0.8 s | A quick starship repair sequence: ratcheting servo tools, a few welding sparks and a rising systems-online chime at the end. |
| 16 | `sfx-gate` | The blast doors of the logo gate (confirm Campaign / Vessel, Launch, each preparation screen) | Fixed, 2.2 s | Heavy armoured blast doors slamming shut with a deep metal boom at the very start, a humming energy lock building in the middle, then the doors grinding open with a hydraulic hiss at the end. |
| 17 | `sfx-upgrade` | An Upgrade point lands on a card of the Upgrade sheet | Free, about 0.5 s | A satisfying upgrade install: a solid mechanical click-lock with a short bright rising synth sparkle. |
| 18 | `sfx-mission-lost` | The game is lost or conceded: the last chord of either loss outro (Act 4; also their still picture) | Free, about 2.5 s | A sombre sci-fi defeat sting: a low falling synth tone with a distant failing engine and fading radio static. Dignified, not cartoonish. |
| 19 | `ambient-field` | Under the whole game, quietly, while the Field is shown (Ambient sound slider) | Loop, 30 to 60 s | A calm deep-space command bridge ambience: soft low engine hum, faint distant electronics and air vents, very subtle, no melody, seamless loop. |
| 20 | `music-menu` | The Command Deck menus (Music slider) | Loop, 1 to 2 min | Atmospheric orchestral-electronic sci-fi menu music: slow and confident, warm synth pads, soft pulse, a distant heroic brass motif, seamless loop, no vocals. |

Ambient and music must loop without a gap: ask the AI for a "seamless loop" and send one file each (versions are fine too). They play only once their files arrive; the sliders are already there.

## Batch 3: the loss outros (designer 2026-11-24)

A lost or conceded game plays one of two films at random, **Signal Lost** (the tactical display failing) or **Withdrawal** (the Flagship jumps away from the lost planet); both end on `sfx-mission-lost` (batch 2, #18). These are already hooked in (`briefing/soundHooks.ts`): each plays as soon as its file is uploaded. Same rules as batch 1 and 2; add the common style to each prompt. Look at them in System options > "Play Signal Lost" / "Play Withdrawal".

| # | File name | When it plays | Length | Prompt |
|---|---|---|---|---|
| 1 | `sfx-hostile-surge` | Signal Lost, Act 1: crimson swarms start pouring over the tactical display | Free, about 2 s | A hostile alien swarm rising on a radar: a swelling insect-like electric chitter with a low ominous drone underneath, growing closer. |
| 2 | `sfx-signal-glitch` | Signal Lost, Act 2: the command link fails, the display tears and crackles | Fixed, about 3.3 s (gets worse to the end) | A failing hologram transmission: digital glitch stutters, crackling static bursts and dropouts that grow harsher and more broken toward the end. |
| 3 | `sfx-beacon-lost` | Signal Lost, Act 3: the last beacon flares white and goes dark | Fixed, 0.5 s | A last beacon dying: a short bright electric flare that snaps off into silence, with a faint falling tone. |
| 4 | `sfx-screen-off` | Signal Lost, Act 3: the display collapses to a line, then a point | Fixed, 0.9 s | An old CRT monitor switching off: a quick high-pitched collapsing whine and a soft electric pop, then nothing. |
| 5 | `sfx-overrun` | Withdrawal, Act 1: crimson veins spread over the planet's night side | Free, about 2.5 s | A planet being overrun, heard from orbit: a deep distant rumble, muffled far-off explosions and a low hostile hum swelling. |
| 6 | `sfx-evac-launch` | Withdrawal, Act 2: twelve evacuation craft lift off | Free, about 1.5 s | Several small shuttles launching in quick succession: overlapping short thruster ignitions and whooshes fading upward. |
| 7 | `sfx-craft-lost` | Withdrawal, Act 2: hostile fire hits one craft and it bursts | Fixed, 0.6 s | A small shuttle hit by an energy bolt: a sharp zap and a compact distant explosion, slightly muffled, sad. |
| 8 | `sfx-jump-charge` | Withdrawal, Act 3: the jump drive gathers light at the prow | Fixed, 1.6 s (ends on the jump) | A starship jump drive charging: a rising, accelerating energy whine with a deep pulsing throb, building tension to a peak. |
| 9 | `sfx-jump` | Withdrawal, Act 3: the white flash, the ship stretches away and is gone | Free, about 1.5 s | A hyperspace jump: a sudden bright boom-whoosh that stretches and fades into the distance, leaving a soft ringing tail. |

## Batch 4: two more victory outros (designer 2026-11-27)

**Homecoming** (the Flagship comes home: jump, honour guard, salute, docking) and **Star Chart** (the Campaign's missions become a constellation in a galaxy; made longer and bigger 2026-11-27, about 21 s: three more sounds, 8-10, and number 7 moved). Already hooked in (`briefing/soundHooks.ts`): each plays as soon as its file is uploaded. Both end on `playVictoryResolve`, the victory outros' shared last chord (no file yet). Same rules as the batches before; add the common style to each prompt. Look at them in System options > "Play Homecoming" / "Play Star Chart".

| # | File name | When it plays | Length | Prompt |
|---|---|---|---|---|
| 1 | `sfx-jump-arrival` | Homecoming, Act 1: the Flagship drops out of its jump with a flash | Free, about 1.5 s | A starship arriving from hyperspace: a reversed rushing whoosh that snaps into a deep bright boom, then a low engine rumble settling. |
| 2 | `sfx-escort-flyby` | Homecoming, Act 2: fourteen escort craft peel in round the Flagship | Free, about 2.5 s | A squadron of small fighters flying past in formation: overlapping engine whooshes panning by, light and fast, confident. |
| 3 | `sfx-salute-burst` | Homecoming, Act 3: one salute burst per mission won (several in a row) | Free, about 1.2 s | A sci-fi victory firework: a short rising whistle, a soft energy pop and a crackling shimmer of sparks fading out. Festive, not explosive. |
| 4 | `sfx-dock-clamp` | Homecoming, Act 4: the Flagship's clamps lock onto the docking arm | Fixed, 0.8 s | Heavy docking clamps locking: a deep metal clunk, a hydraulic hiss and a short confirming chime. |
| 5 | `sfx-star-ignite` | Star Chart, Act 1: one star ignites per mission won (several in a row) | Free, about 0.8 s | A star igniting in space: a soft rising shimmer that blooms into a clear bell-like chime with a gentle glow tail. |
| 6 | `sfx-constellation-link` | Star Chart, Act 2: streams of light draw the constellation star to star | Free, about 2.5 s | Threads of light connecting stars: a flowing, sparkling energy stream with soft rising harp-like tones, calm and wondrous. |
| 7 | `sfx-chart-ascend` | Star Chart, Act 3: the camera flies far back through streaking stars and tilts down onto a whole galaxy (changed 2026-11-27: now after the new star is born) | Free, about 3.3 s | A vast cosmic reveal: a deep rushing whoosh pulling away into the distance that opens into a swelling airy choir-like synth pad with a wide shimmering tail. |
| 8 | `sfx-chart-unfold` | Star Chart, Act 2: a star chart (rings, degree ticks, the Campaign's name) unfolds round the finished constellation (added 2026-11-27) | Free, about 1.4 s | An ancient astronomical instrument unfolding in light: soft rotating mechanical ticks and clicks of brass rings, a rising glassy shimmer, precise and elegant. |
| 9 | `sfx-star-nova` | Star Chart, Act 3: every star pours its light into the middle and a new star is born (white flash, rays, shock rings) (added 2026-11-27) | Free, about 2.5 s | The birth of a star: a short inhaling rise that bursts into a huge bright, warm boom with a ringing crystalline shimmer and a long glowing tail. Triumphant, not violent. |
| 10 | `sfx-galaxy-wave` | Star Chart, Act 4: a wave of the Company's light crosses the whole galaxy; the galaxy's core answers with a flare (added 2026-11-27) | Free, about 3 s | A wave of light sweeping across a galaxy: a wide airy whoosh that spreads outward with a sparkling shimmer, then a deep soft resonant swell as the core answers. Majestic, final. |

## Batch 5: Sunforge, the sixth victory outro (designer 2026-11-28)

**Sunforge** (about 27 s, five acts): the Company seals the system's star in a shell of hexagonal panels, one keystone per mission won closes the last gap, total eclipse, the shell ignites, polar jets erupt, and the Company's light spreads across the system. Already hooked in (`briefing/soundHooks.ts`): each plays as soon as its file is uploaded. It ends on `playVictoryResolve`, the victory outros' shared last chord. Same rules as the batches before; add the common style to each prompt. The quiet beat in the eclipse (13.2-15.0 s) is meant to be nearly silent, so the jets hit harder. Look at it in System options > "Play Sunforge".

| # | File name | When it plays | Length | Prompt |
|---|---|---|---|---|
| 1 | `sfx-forge-swarm` | Act 1 (1.5 s): the Flagship's bay opens and a swarm of construction drones streams out to the star | Free, about 3 s | A swarm of hundreds of tiny construction drones launching: a rising insect-like electronic buzz and flutter, thousands of soft whirs blending into one moving cloud that pans away. |
| 2 | `sfx-forge-shell` | Act 2 (4.9 s): panels fly in and lock round the star, hundreds of them, for about 6 s | Free, about 6 s | A huge structure being assembled in space: a steady rhythm of metallic locks and clanks at many distances, welding hisses and sparks, under a low rising drone. Busy, mechanical, growing. |
| 3 | `sfx-forge-keystone` | Act 3: one heavy keystone locks into the last gaps (once per mission won, up to 12 in a row) | Fixed, about 0.6 s | A massive keystone panel locking into place: a deep, heavy metal slam with a short resonant ring, like a vault door closing, slightly reverberant. |
| 4 | `sfx-forge-eclipse` | Act 3 (13.2 s): the last light goes out: total eclipse | Free, about 1.6 s | The sound of all light going out: a soft descending whoosh that sinks into a deep low hum, then near silence. Tense, awed. |
| 5 | `sfx-forge-thrum` | Act 3 (13.8 s and 14.45 s): the dark shell thrums twice (two in a row) | Fixed, about 0.5 s | A deep heartbeat-like pulse of a giant machine: a sub-bass thump with a faint electric shimmer, felt more than heard. |
| 6 | `sfx-forge-ignite` | Act 4 (15.0 s): the shell's seams light from pole to pole in 1.2 s | Free, about 1.6 s | A giant energy grid igniting in a sweeping wave: a fast rising electric crackle that rolls across, with a bright humming chord building underneath. |
| 7 | `sfx-forge-jets` | Act 4 (16.6 s): polar jets erupt, white flash, shake, shock ring (the film's big moment) | Free, about 3.5 s | A colossal stellar eruption: a huge deep boom with a blinding bright burst, a roaring rush of plasma jets and a wide shockwave sweeping past, then a long rumbling tail. Epic, overwhelming, triumphant. |
| 8 | `sfx-forge-relay` | Act 5: a beam reaches one world (once per mission won, up to 10 in a row) | Fixed, about 0.6 s | An energy beam reaching a distant planet: a quick bright zap that travels away and lands with a soft chime-like ping. |
| 9 | `sfx-forge-lattice` | Act 5 (22.0 s): a lattice of light spreads across the whole system | Free, about 3 s | A network of light spreading across a star system: a wide airy shimmer expanding outward with soft crystalline chimes, settling into a calm, majestic pad. |

## Batch 6: Withdrawal's attacks (designer 2026-12-01)

**Withdrawal** was reworked: the capital ship is hit eleven times before it jumps (siege lances from the ground, swarms of seeker bolts, and one last lance that breaches the hull, followed by a chain of explosions). Already hooked in (`briefing/soundHooks.ts`): each plays as soon as its file is uploaded; the batch 3 sounds stay as they were (`sfx-craft-lost`, `sfx-jump-charge`, `sfx-jump` now come later in the film). Same rules as the batches before; add the common style to each prompt. Upload two or three versions of `sfx-hull-impact` (`-2`, `-3`): the bolts come three and four in a row. Look at it in the Animations gallery > Withdrawal.

| # | File name | When it plays | Length | Prompt |
| --- | --- | --- | --- | --- |
| 1 | `sfx-siege-lance` | Acts 1-2 (1.3 s, 3.2 s, 4.95 s): a beam from the ground burns into the Flagship's hull | Free, about 1.5 s | A massive energy beam fired from a planet's surface striking a warship's armour: a short charged crackle, then a heavy searing beam roar that ends in a deep metallic impact boom and a groan of tearing hull. Heavy, violent. |
| 2 | `sfx-hull-impact` | Act 2: one seeker bolt slams into the hull (3 and 4 in a row, about 0.13 s apart) | Fixed, about 0.7 s | A guided energy missile hitting a starship's hull: a fast incoming whine cut off by a hard punchy explosion with a metallic crunch and debris rattle. Short, heavy. |
| 3 | `sfx-hull-breach` | Act 3 (6.15 s): the heaviest lance breaches the hull amidships, five explosions run along it within a second | Free, about 2.5 s | A warship's hull breached: a huge deep detonation, then a rolling chain of secondary explosions travelling along the ship, metal shrieking and air venting into space. Catastrophic, overwhelming. |

## Batch 7: Void Seal, the seventh victory outro (designer 2026-12-05)

**Void Seal** (about 25.5 s, five acts): the darkness that swallowed the Field is a ragged dark cloud in space; the Flagship strikes one seal anchor per mission won into its smouldering edge, threads of light weave a web over it and draw it closed, the spinal lance fires, the void collapses to a point, holds its breath, and every swallowed star comes back as a ring of light passes. Already hooked in (`briefing/soundHooks.ts`): each plays as soon as its file is uploaded. It ends on `playVictoryResolve`, the victory outros' shared last chord. Same rules as the batches before; add the common style to each prompt. The held breath after the collapse (15.45-16.3 s) is meant to be nearly silent, so the release hits harder. Upload two or three versions of `sfx-seal-anchor-strike` (`-2`, `-3`): the anchors come up to 12 in a row. Look at it in the Animations gallery > Void Seal.

| # | File name | When it plays | Length | Prompt |
| --- | --- | --- | --- | --- |
| 1 | `sfx-void-drone` | Act 1 (0.3 s): the film opens on the dark void | Free, about 4 s | The presence of a void in space that swallows light: a very low, uneasy drone with a faint distorted breathing texture and distant crackles. Ominous, slow. |
| 2 | `sfx-seal-anchor-launch` | Act 2 (from 4.9 s): one seal anchor leaves the Flagship's spine (once per mission won, about 0.26 s apart) | Fixed, about 0.6 s | A heavy magnetic anchor launched from a warship: a short pneumatic thump and a rising electric whoosh. |
| 3 | `sfx-seal-anchor-strike` | Act 2: an anchor strikes the void's edge (once per mission won) | Fixed, about 0.8 s | An energy spike driven into a field of darkness: a hard metallic impact with a crackling sizzle and a short low ring. |
| 4 | `sfx-seal-weave` | Act 2-3 (8.75 s): threads of light run round the edge and then across the void, for about 3.5 s | Free, about 3.5 s | Strands of light being woven across a dark net: many quick bright zips and taut wire-like hums overlapping, building in density. |
| 5 | `sfx-seal-thrum` | Act 3 (12.95 s and 13.95 s): the net pulls the void closed (two in a row) | Fixed, about 0.8 s | A giant net of light pulled taut: a deep plucked-cable thrum with a heavy low pulse and a faint electric shimmer. |
| 6 | `sfx-seal-lance-charge` | Act 3 (13.3 s): the spinal lance charges at the bow for about 1.9 s | Fixed, about 1.9 s | A huge spinal energy weapon charging: a rising electric whine climbing in pitch with crackling arcs, ending at a held peak. |
| 7 | `sfx-seal-lance-fire` | Act 4 (15.2 s): the lance fires into the void | Free, about 1.2 s | A colossal energy lance firing: a deep powerful blast with a searing beam roar, short and heavy. |
| 8 | `sfx-void-collapse` | Act 4 (15.45 s): the void collapses to a point, then silence | Free, about 0.9 s | A void collapsing into a single point: a fast inward-sucking implosion whoosh that cuts to sudden silence. |
| 9 | `sfx-void-release` | Act 4 (16.3 s): white flash, a ring of light out through the camera, the picture shakes (the film's big moment) | Free, about 3.5 s | Light bursting back out of a collapsed void: a huge bright boom with a rushing shockwave that sweeps past, a blinding shimmer and a long glowing tail. Epic, liberating. |
| 10 | `sfx-starlight-return` | Act 4 (16.65 s): every swallowed star comes back as the ring passes | Free, about 2.5 s | Thousands of stars reappearing: a wide sparkling shimmer of soft crystalline chimes spreading outward, warm and hopeful. |

## Batch 8: Flyover, a mission win (designer 2026-12-05)

**Flyover** (about 5.8 s, on the Field after a mission won, one of twelve wins at random): the Flagship itself sweeps low over the Field, drops a salute flare on every sector, pulls up with a boom and climbs out through the Mission bar, which turns gold. Already hooked in (`briefing/soundHooks.ts`): each plays as soon as its file is uploaded. The banner keeps the shared `sfx-mission-complete`. Same rules as the batches before; add the common style to each prompt. Upload two or three versions of `sfx-flyover-salute` (`-2`, `-3`): the volleys come about 0.2 s apart. Look at it in the Animations gallery > Flyover.

| # | File name | When it plays | Length | Prompt |
| --- | --- | --- | --- | --- |
| 1 | `sfx-flyover-approach` | Act 1 (0.15 s): the Flagship's engines swell beyond the edge of the Field | Fixed, about 0.6 s | A capital ship's engines approaching from a distance: a deep rising rumble with a building electric whine. |
| 2 | `sfx-flyover-pass` | Act 2 (0.75 s): the Flagship roars in low over the board for about 2 s | Fixed, about 2 s | A huge starship flying low overhead: a heavy roaring engine pass that swells, rattles and pans across, with a deep doppler drop. |
| 3 | `sfx-flyover-salute` | Act 2 (1.0-2.45 s): a volley of salute flares leaves its flanks (several, about 0.2 s apart) | Fixed, about 0.4 s | Signal flares fired in salute: a quick sharp pop with a bright fizzing hiss. |
| 4 | `sfx-flyover-boom` | Act 3 (2.75 s): it pulls up and a boom runs over the board | Free, about 1.5 s | A sonic boom as a starship climbs away: a sharp double crack and a deep rolling thunder with a rush of wind. |
| 5 | `sfx-flyover-bar` | Act 3 (3.25 s): it crosses the Mission bar, which turns gold | Fixed, about 0.6 s | A triumphant energy chime as a goal is locked in gold: a bright rising shimmer that lands on a warm metallic ping. |

## Batch 9: two Salvage milestones (designer 2026-12-06)

**Mirror Relay** (about 5.2 s, on the Field when the fifth Power Node is taken in a Salvage mission, one of four at random): the node folds into a floating crystal, four relay mirrors unfold over it, a lance from orbit charges it, and a braided beam bounces mirror to mirror drawing a five-pointed star, then the crystal blooms. **Hardlight Pyramid** (about 5.4 s, when the third sector is Cleared with five Power Nodes taken, one of four at random): a pylon rises from each Cleared sector, beams join their tips into a pyramid of hard light, it locks gold and fires a ray up off the page, then folds flat. Already hooked in (`briefing/soundHooks.ts`): each plays as soon as its file is uploaded. The count going up keeps the shared `sfx-kill-confirmed` place (`playKillConfirmed`). Same rules as the batches before; add the common style to each prompt. Upload two or three versions of `sfx-relay-bounce`, `sfx-relay-mirror` and `sfx-pyramid-pylon` (`-2`, `-3`): they come four or three in a row (the game also raises the volume a little each time). Look at them in the Animations gallery > Salvage milestones.

| # | File name | When it plays | Length | Prompt |
| --- | --- | --- | --- | --- |
| 1 | `sfx-relay-mirror` | Mirror Relay, Act 1 (0.75-1.2 s): a relay mirror unfolds out of light over the crystal (four, 0.15 s apart) | Fixed, about 0.4 s | A small crystal panel snapping open out of light: a bright glassy shimmer with a soft mechanical click. |
| 2 | `sfx-relay-charge` | Mirror Relay, Act 2 (1.55 s): a lance of light from orbit strikes the crystal, which charges for 0.45 s | Fixed, about 0.8 s | A beam of light striking a crystal from above: a sharp bright impact followed by a short rising crystalline hum. |
| 3 | `sfx-relay-bounce` | Mirror Relay, Act 3 (2.2, 2.4, 2.6, 2.8 s): the beam bounces off a mirror (four in a row) | Fixed, about 0.3 s | A laser beam reflecting off a mirror: a quick bright ricochet zing with a glassy ring. |
| 4 | `sfx-relay-lock` | Mirror Relay, Act 3-4 (3.0 s): the star closes at the crystal and it blooms, a ring of light runs over the Field | Free, about 1.5 s | A star of light locking into place: a radiant chord-like swell with a deep soft boom and a sparkling tail. |
| 5 | `sfx-pyramid-pylon` | Hardlight Pyramid, Act 1 (0.5, 0.75, 1.0 s): a pylon rises out of a Cleared sector (three in a row) | Fixed, about 0.5 s | A metal pylon rising fast out of the ground: a heavy hydraulic thrust with a short grinding rumble and a hum switching on. |
| 6 | `sfx-pyramid-link` | Hardlight Pyramid, Act 2 (1.55, 1.75, 1.95 s): a beam leaves a pylon's tip for the next (three in a row) | Fixed, about 0.35 s | An energy beam firing between two towers: a quick electric zap with a bright humming tail. |
| 7 | `sfx-pyramid-rise` | Hardlight Pyramid, Act 2-3 (2.25 s): beams climb to the apex, the faces fill with hard light (about 1 s) | Fixed, about 1 s | A structure of solid light forming: a rising shimmering hum with crackling energy, building in pitch. |
| 8 | `sfx-pyramid-lock` | Hardlight Pyramid, Act 4 (3.3 s): the pyramid locks gold, the apex fires a ray up off the page | Free, about 1.5 s | A pyramid of light locking and firing a beam into the sky: a bright resonant lock clang, a powerful upward energy blast and a shimmering tail. |

## Music (designer 2026-12-19)

Made with ElevenLabs Music (instrumental), looped and checked here; masters and demos in the project files `audio/music-samples-1..5`, plan in `audio/music-plan.md`. Encoded at 80 kbps mono. Played by `src/web/music.ts` on the music bus (the ambient bed on the ambient bus); decoded only when first needed.

| File | Name in the Menu | When |
| --- | --- | --- |
| `music-theme` | Main theme | Command Deck, briefing, Mission Preparation (looped) |
| `music-wave-drift`, `-vigil`, `-orbit`, `-meridian`, `-halo`, `-waypoint` | Drift, Vigil, Orbit, Meridian, Halo, Waypoint | Command phase: Continuous (always full; 1-2 loops, then the next) or Waves (quiet at a tenth of the volume; a trigger lifts it for about 75 s; one full piece after 4-6 min of quiet); shuffled; an Omega destroyed switches piece at once under the sting |
| `music-overload-c`, `-a3`, `-a3-soft` | Overload C, A3, A3 soft (A removed 2026-12-19: two repeating notes) | Overload (and 90 s after an Omega is revealed): 6 s crossfade in, another piece after about 150 s, 2 s back to command music (designer 2026-12-19: fast); shuffled |
| `music-sting-omega`, `-pulse`; `music-lift-momentum` | Omega down (sting), Omega down: Pulse, Momentum (Echo removed 2026-12-31) | an Omega unit destroyed, one at random (never the same twice in a row): a short sting on top of the piece playing (a light dip), or in play Momentum instead of the piece, once, then the next piece (choir, fanfare, impact, taiko removed: too triumphant); the music dips under it |
| `ambient-field`, `ambient-bridge`, `ambient-hull` | (not named) | ambient beds: one at random each time play starts (never the one before), 8 s fade in, looped through that mission's Overloads (Ambient slider) |
| `ambient-oneshot-sensor-ping`, `-comms`, `-coolant-vent`, `-reactor-swell`, `-hull-settle`, `-airlock-cycle` (`-power-shift` removed 2026-12-31) | (not named) | ship sounds now and then in play (Ambient slider, random pan, never the same twice): every 25-60 s while the music is quiet, 60-120 s (quieter) while it plays full; in an Overload only reactor swell, coolant vent; none in menus or films, none after 2 min untouched. Rejected: data chatter (too high), servo relays (stands out); hull groan / drone pass held back. |

The game Menu shows the piece playing ("Now playing") with a Copy name button. Rejected: the first tense Overload loop, A2, C2, C3, C3 soft, F, G. Only two gameplay pieces so far, so Continuous alternates Drift and Vigil; more gameplay pieces would add variety. Waiting for the designer: D and E.

## Already in place for later

The briefing, intro, outro films and mission celebrations already have empty sound places in `src/web/briefing/soundHooks.ts` (about 60 of them: hover, chips, Threat level, engine hum, every celebration act). They are the next batches. The Field sounds above get the same kind of place when the files arrive.

Still to make after batches 2 and 3: a unit turning, hover, the intro's engines, the outros' and celebrations' acts, more music (in the game, the Overload).

## Approved style (designer 2026-12-19: "Those sound exactly like what I wanted ... Remember the prompts")

Warm cinematic synth with a few organic touches; futuristic, spacious, neither sad nor triumphant; no drums, no vocals. Model `eleven_music_v2_5`, instrumental. Reuse these prompts (change key, tempo and instruments a little for variety). Approved: Meridian (great), Pulse and Echo (great), Momentum (perfect); Waypoint (maybe), Halo (too repetitive, in the game to test).

- **Meridian** (gameplay piece, 120 s, looped): "Warm cinematic synth score for a sci-fi strategy game, instrumental, D Dorian, 72 BPM. Lush analog synth pads that slowly breathe and evolve, a soft warm synth lead with gentle glide playing long, unhurried phrases, a deep round analog bass on chord roots. Organic touches: a felt piano answering the lead sparsely, a soft bowed cello doubling the bass now and then, distant airy breath textures. Futuristic, spacious, quietly confident, neither sad nor triumphant. No drums, no percussion, no hits, no risers, no vocals. Steady from start to end with no fade-in and no fade-out."
- **Meridian variants** (made 2026-12-27; designer 2026-12-30: "none of the other melodies you generated sound like Meridian, the song I really liked"): **Voyage** kept as a backup, not in the game ("not the best, but we can use it if we can't find good ones"): project files `audio/backup-music/music-wave-voyage.mp3` (loop, ready to use) and its master beside it. Meridian 2, Cello and Piano rejected: do not add or offer them again. To use Voyage: copy the loop to `art/music-wave-voyage.mp3`, add its name to `NAMES` in `src/web/music.ts`, `npm run build:audio`, publish the sounds. No new variants unless the designer asks.
- **Meridian as a reference** (2026-12-30, samples, not in the game until the designer picks): `eleven_music_v2_5` takes a recording on its `audio` input, and the new song keeps its key and sound. Four songs and a 3:50 version cut from the original (E major, about 71 BPM) in the project files `audio/music-samples-27/`; prompts in `audio/music-plan.md`, batch 27. Short, plain prompts ("keep its melody, its chord progression, its key ...") held closest.
- **Waypoint** (gameplay piece): "Warm cinematic synthwave-ambient score for a sci-fi strategy game, instrumental, F major moving to D minor, 76 BPM. A soft pulsing analog synth bass in slow eighth notes far in the background, warm evolving pad chords, a glassy bell synth and a breathy synth lead sharing a calm melody that keeps developing. Organic touches: soft string ensemble under the pads, a few warm Rhodes chords, light air textures. Purposeful and gently moving forward, like plotting a course between stars; futuristic, warm, not sad, not heroic. No drums, no percussion, no hits, no vocals. Steady from start to end with no fade-in and no fade-out."
- **Halo** (gameplay piece; too repetitive): "Warm cinematic synth ambient score for a sci-fi strategy game, instrumental, D minor with major lifts, 68 BPM. Slow shimmering analog synth arpeggio low in the mix, wide warm Juno-style pad chords that change every two bars, a mellow sine-and-saw synth melody with long notes in front. Organic touches: soft nylon guitar harmonics, a distant warm French horn swell every few phrases, gentle tape warmth. Feels like drifting past a lit space station at night: futuristic, calm, focused, never melancholic. No drums, no percussion, no hits, no vocals. Steady from start to end with no fade-in and no fade-out."
- **Pulse** (short sting on top, 5 s): "Very short, subtle sci-fi music accent, instrumental, 5 seconds, D minor. A soft analog synth swell rises over one second into a single warm, wide synth chord with a gentle shimmering glassy tail and a soft sub bass bloom underneath, then fades out. Understated and futuristic, a quiet acknowledgement, like a target confirmed on a starship console. Not triumphant, no fanfare, no brass, no orchestra, no drums, no hits, no vocals."
- **Echo** (short sting on top, 6 s): "Very short, subtle sci-fi music accent, instrumental, 6 seconds, D Dorian. Three soft descending glassy synth bell notes with long stereo echo over a warm, low analog pad that blooms and fades, a faint filtered noise breath at the end. Calm, futuristic, quietly satisfying, meant to sit on top of ambient game music. Not triumphant, no fanfare, no brass, no orchestra, no drums, no hits, no vocals."
- **Momentum** (lift instead of the current piece, 40 s): "Warm cinematic synth score for a sci-fi strategy game, instrumental, D Dorian, 80 BPM, 40 seconds. Starts directly with a soft but bright analog synth swell into a warm, slightly more upbeat passage: a rippling analog arpeggio in eighth notes, lush pads, a confident synth lead melody of long notes, deep round bass, a soft cello line underneath. A small lift in energy, as after a hard-won moment, but calm and futuristic, never triumphant, no fanfare. No drums, no percussion, no hits, no vocals. Steady energy to the end, no fade-out."

Not wanted: orchestral / choir / taiko / brass fanfares, anything "won a marathon"; too sad (F, G, C3); plain world-music or acoustic pieces without the synth core (batch 6 except Orbit).

### Homecoming, the longer film (2026-12-24)

21.5 s, Debrief at 19.2 s (`src/web/outro/victory/homecoming/times.ts`). `sfx-jump-arrival` (0.6 s), `sfx-escort-flyby` (3.0 s), `sfx-dock-clamp` (14.0 s) and the last chord (17.8 s) are played as before; `sfx-salute-burst` is only for the first version now. New names, no files yet (silent until there are):

| Name | When | What happens |
| --- | --- | --- |
| `sfx-escort-spiral` | 5.7 s, about 2.3 s long | Fourteen escorts fly once round the Flagship, trails of light behind them |
| `sfx-home-stream` | 7.2-9.8 s, one per mission won, each 1.5 s long | A braided stream of light climbs from the cities of the home world |
| `sfx-home-crystal` | 8.7-11.3 s, one per mission won | The stream hardens into a glassy crystal beside the station |
| `sfx-home-shell` | 15.1 s, 2.1 s long, building up | The crystals race round the station and a shell of hexagonal energy cells closes about it |
| `sfx-home-wave` | 17.4 s, the film's peak, deep bass, rings out about 3 s | The shell beats once; a wave of light runs over the whole planet and its cities light up |

### Orbital Claim, the longer film (2026-12-24)

20.8 s, Debrief at 18.8 s (`src/web/outro/orbital/claim.ts`). Everything up to 9.4 s is as before (beam 0.7 s, clamps 5.65 s, grid 7.6 s, "ASSET SECURED" 8.9 s); the last chord is now at 17.8 s. New names, no files yet:

| Name | When | What happens |
| --- | --- | --- |
| `sfx-claim-build` | 10.0 s, 3.8 s long, deep and rolling outwards | Spires of metal and light push up out of the ground in a wave, white-hot at the foot |
| `sfx-claim-beacon` | 15.7-17.6 s, one per mission won | A far-off beacon beam lights on the horizon, a ring of light over the ground |
| `sfx-claim-dawn` | 16.8 s, swelling to 20.2 s | The sun comes up over the claimed world |

### Film sound in the game, deep bass, and noise to avoid (2026-12-24)

In the game since 2026-12-24: the Capital ship intro (its score also under the 1.5 s intro and the mission intro), Void Seal, Withdrawal, Homecoming, Orbital Claim, Terraformer 2.0, Sunforge, Surface Terraform, Signal Lost, Star Chart (`src/web/filmSound.ts`: score, background sounds, loudness of each effect; files `music-film-<id>.mp3` stereo 96 kbps, `ambient-film-<name>.mp3`; loaded only when the film plays). A film's score is lined up on its biggest moment (the burn at 9.3 s, the release at 16.3 s, the jump at 7.3 s).

**What gives the deep bass** (measured in the intro, which the designer liked: "My home PC sound system was shaking ... movie-like"): (1) a long layer at 45-80 Hz, about 10 dB louder than the middle tones; (2) under each big hit a sub drop, a pure tone sliding down from about 90 to 40 Hz in half a second, and a low rumble below it; (3) a quieter moment just before the hit. Generated effects alone are often thin down there, so the drop and the rumble are added when the file is mastered. In a prompt: "massive sub bass boom, movie theatre low end, clean tone". Small phone and tablet speakers cannot play these tones; the hits keep enough middle tones to be heard there.

**Never: the "old plastic bag" noise** (designer 2026-12-24): dry, uneven crackling above about 1,500 Hz that goes on after a sound's start. It comes from prompts with crackle, sizzle, electric, sparks, debris. Say "clean and smooth, no crackle, no rustle, no hiss, no sparks" instead but do not cut a sound's top off below about 2,500 Hz: thumps cut at 750-1,000 Hz came out as "dull empty metal bucket sounds" (designer, the same day). Let clean tones (a falling synth, a glowing chord) carry the bright part instead of noise, take a little out of 230-650 Hz, and avoid the words metal, clank, vault in prompts. A confirming tone must rise, not fall (the first orbit lock fell and sounded like a failure).

Prompts that worked:

- Anchor launch (the fourth; the magnetic cannon, the muffled thump and the falling synth tone were all rejected): "Huge spacecraft drone flying past the camera very fast: one smooth deep Doppler whoosh passing from left to right, heavy air, warm low body, sleek futuristic, cinematic film trailer pass-by, no laser, no metal, no crackle, no high pitch"
- Anchor strike: "A gigantic metal anchor slamming home and locking: one single deep solid impact, like a huge vault door struck underwater, with a clean low bell-like resonance ringing out and a massive sub bass boom, cinematic, clean tone, no crackle, no sizzle, no electricity, no rustle, no debris"
- Jump: "A massive capital starship jumping to faster than light right in front of the camera: an immediate gigantic deep boom, space itself bending with a huge low pitch dive, then a long rolling sub bass rumble fading into the distance, enormous weight, movie theatre low end, no hiss, no crackle, no high whoosh"
- Jump charge: "A huge starship jump drive gathering power: a deep throbbing engine hum that swells steadily louder and slowly rises in pitch over two seconds, heavy sub bass pulses getting faster, stops at full power, warm and massive, no whine, no crackle, no hiss"
- Grid sweep (Orbital Claim, for approval): "A vast energy grid powering up and sweeping out across a planet: a deep smooth synth power-up hum that swells outward and settles, thick warm low tones, heavy sub bass, clean and continuous, no crackle, no electric sparks, no zaps, no rustle, no hiss, cinematic sci-fi"

### Terraformer 2.0, the longer film (2026-12-24)

21.0 s, Debrief at 18.8 s (`src/web/outro/terraformer2/dawn.ts`). Everything up to 12.1 s is as before (doors 0.45 s, thrusters from 3.65 s, upper air 6.3 s, pylons anchor from 9.15 s, each beam 0.35 s later); the last chord is now at 17.2 s. New names, no files yet:

| Name | When | What happens |
| --- | --- | --- |
| `sfx-world-dawn` | 12.4 s, about 3 s | The sun breaks over the edge of the world, warm light floods in |
| `sfx-world-wave` | 13.0 s, 5.4 s long, deep and rolling away | A wave of living land and sea runs from the sector to the horizon |

### Surface Terraform, the longer film (2026-12-24)

20.5 s, Debrief at 18.0 s (`src/web/outro/surface/river.ts`). Everything up to 10 s is as before (plumes 1.4 / 1.75 / 2.05 s, the eye opens 3.15 s, sun 5.0 s, water 6.6 s); the last chord is now at 16.6 s. New names (in the game since 2026-12-24, with `sfx-ship-descend` at 15.6 s, the ship coming down over the sea; two scores, one at random):

| Name | When | What happens |
| --- | --- | --- |
| `sfx-river-flight` | 10.2 s, 4.6 s long | The camera flies low and fast down the river, past a spire on the right (about 11.6 s) and one on the left (about 12.5 s) |
| `sfx-river-sea` | 14.8 s, about 3 s, deep and wide | The canyon walls fall away and the new sea opens |

### Deeper gameplay bass and Sunforge's plates (2026-12-24)

Made here from the sounds already in the game (no credits): a sub drop under each hit of `reveal-omega`, `flagship-hit`, `overload-start`, `ally-drop`, `mecha-land` and `destroyed` (every version); `reveal-omega` also has a soft tail (its file was cut off at 1.5 s, which clicked). `sfx-forge-keystone` (1-3) are cut from the deep drops in `sfx-forge-shell`, each starting with its hit. The script is in the project files, `audio/film-batch-20/mk.py`.

### Signal Lost (2026-12-24)

In the game: score `music-film-signal`, room `ambient-film-signal-room` (gone with the display at 7.5 s), effects hostile-surge 0.4 s, `sfx-sector-fall` (two versions) as each ring falls (0.95 / 2.05 / 3.2 / 4.3 / 5.4 s), signal-glitch 2.9 and 4.7 s, beacon-lost 6.3 s, screen-off 6.8 s. Their tops are cut (the first ones rustled).

### Star Chart with the ship's jump (2026-12-24)

23.4 s, Debrief at 20.4 s (`src/web/outro/victory/starchart/leap.ts`). The first film's moments all come 2.4 s later:

| When | What happens | Sound |
| --- | --- | --- |
| 0.5 s, 1.8 s long, rising | The ship close by; light is drawn in to her bow | `sfx-chart-charge` (made 2026-12-24) |
| 2.3 s | She jumps: white flash, she becomes a streak of light | `sfx-chart-jump` (made 2026-12-24) |
| 3.4 to 6.8 s | A star lights for each mission won | `sfx-star-ignite` |
| 7.5 s | The links are drawn | `sfx-constellation-link` |
| 7.75 s | The ship drops out of the jump, large and calm | `sfx-chart-return` (made 2026-12-24) |
| 9.9 s, 1.4 s long | The star chart unfolds | `sfx-chart-unfold` |
| 11.9 s, then 12.8 s | The stars give their light; a new star is born (the biggest moment) | `sfx-star-nova` at 12.8 s |
| 13.3 to 16.6 s | The camera flies back to the whole galaxy | `sfx-chart-ascend` |
| 17.0 to 20.0 s | A wave of light crosses the galaxy; its core answers at about 17.6 s | `sfx-galaxy-wave` |
| 19.8 s | Last chord | |

In the game since 2026-12-24: the approved score and effects, the same cut begun 2.4 s earlier with a short breath before the jump (`music-film-starchart`, background `ambient-film-galaxy`). The first film (lighter films) plays the same score from 2.4 s in (`soundLead`).

### Pieces heard as they touch (2026-12-24)

Homecoming: `sfx-home-crystal` (1-3) now starts with its hit, 0.4 s after the light arrives, as the pieces touch the ring (`HOMEWARD.LOCK`); before, it swelled first. Surface Terraform: `sfx-lifter-pass` 9.5 s (overhead at 10.9 s), `sfx-bridge-lock` 12.25 and 13.65 s as the bridges' halves meet. Script: project files `audio/film-batch-21/mk.py`.

### The celebrations: bass, no voice (2026-12-25)

Designer: no "target secured" in the kills; "some bass sound ... in tasteful amounts". Made here (no credits): `sfx-deep-drop` (three versions: a 90 to 40 Hz fall with a rumble), `sfx-deep-boom` (two: the big hit), `sfx-deep-swell` (a slow rise before it), `sfx-count-lock` (the soft two-note tone as a count goes up; `playKillConfirmed`, in place of the voice, which only Orbital Claim keeps). At most one or two of them a celebration, at its great moments. The 3D mission wins name their sounds in their films (`celebrate/hd/winA.ts`, `winB.ts`, `winC.ts`: `sounds`), all of them sounds approved in the outros.

The 8 Salvage milestones in 3D (the same day) use no new files: approved sounds by name (`playCelebrationSound` in `celebrate/hd/salvageA.ts`, `salvageB.ts`), with one or two of the deep notes each.

### The gameplay's sounds (2026-12-25)

Designer: "generate new sounds ... in all missing places in gameplay", "more variants for me to pick from", "about 3-6 played at random". The list of all of them, with where each is used, is `src/web/soundList.ts`. 519 takes made with `eleven_text_to_sound_v3` (about 1,070 credits), measured (start, loudness on a small speaker, shrill top, crackle, clean end), levelled to one loudness; the best 4 to 6 of each are in the game, 184 more are spares on the listening page (https://claude.ai/artifact/RGhWbP17Fvsrvns3oumrxd). Everything in project files `audio/gameplay-batch-25/`: `all-takes.zip`, `takes.json` (take -> its prompt), `map.json` (take -> file in the game), `spare.json` (spare on the page -> take).

What made good prompts: name the thing and the moment first; "warm synth", "mid-range", "close, clear", "deep bass", "starts at once", "no hiss". "Soft", "muted" and "gentle" came out nearly silent or shrill; "low" or "sub-bass" alone came out as rumble a tablet cannot play.

Files: a master `art/sfx-<name>.mp3`, `-2` ...; small copies of the listed sounds go to `art/audio/game/` and travel in packs, one per group of the list (`npm run build:packs`; `npm run build:audio` does both). A pack is one file on the published page, so a changed sound means publishing its pack only.

### The first Soundbooth list (2026-12-31)

The designer's changes made permanent, and 72 new versions of 14 sounds from 151 takes (`eleven_text_to_sound_v3`, about 300 credits), chosen by measurement (starts at once, loud enough on a small speaker, no shrill top). Numbers per sound: `tests/batch14.txt` T14_GSND_04. Takes, prompts (`takes.json`), take -> file (`map.json`): project files `audio/gameplay-batch-28/`. A removed version's number is never used again. `sfx-implosion` and `sfx-jump-away` are the celebrations' own copies of `sfx-void-collapse` and `sfx-chart-jump`, which stay as they are for the films.

The designer's taste, from what they kept and turned off: short and quick for things that happen often (Hit, Wreck, Mecha lands, Boost, Threat added); fewer high notes (Gyro drained); the voice-like Omega reveals are welcome; electronic, sci-fi, not musical fanfare for Mission Complete.

### The second Soundbooth list (2027-01-01)

42 versions of 16 sounds removed; `fizzle` 13-17 and `shield-up` 8-13 new, from 24 takes (`eleven_text_to_sound_v3`, about 400 credits), chosen by measurement (falling pitch for Fizzle, length for Shield gained). Takes, prompts, map: project files `audio/gameplay-batch-29/`. The designer's taste: Fizzle is a classic magical fizzle (a spell that fails), not a machine that stalls; Shield gained at 2 seconds was far too long, about half a second is right. The removed Mecha lands versions are kept in the project files `audio/removed-mecha-land/` and on the designer's PC (they asked for them).
