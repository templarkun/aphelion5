# Outros

What the player sees at Game End (Core Rules 10.3) after the last mission is won: a short film,
then the Campaign Debrief card with the final score. Screen only: no rule lives here. A lost or
conceded game plays one of the two loss outros at random (designer 2026-11-24, below), then the
same Debrief card ("Campaign lost" / "Campaign conceded").

There will be several outros, one planned per Company. Which Company gets which is the designer's
choice, made at the very end of development (designer 2026-11-27): `OUTRO_OF_COMPANY` in `index.ts`
is empty, so until then a won Campaign plays one of `VICTORY_POOL` at random for any Company
(`pickVictoryOutro`: Terraformer 2.0, Surface Terraform, Orbital Claim, Homecoming, Star Chart, Sunforge, Void Seal;
Terraformer 1.0 is kept only to compare). `DEFAULT_OUTRO` is used only when nothing else fits.

| Outro | What it is |
| --- | --- |
| `terraformer2` | (Redrawn in high detail 2026-12-24 and longer, terraformer2/dawn.ts, hd.ts; the film as first made is `terraformer2-first`, gallery only; what follows describes it.) Terraformer 2.0 (designer 2026-11-17), in the random pool. Industrial terraforming: the bay doors open, the pylons (atmospheric processors: reactor core, four folding wings, anchor spike, braking thrusters on top, firing down) are lowered out, drift free for 1.2 s while they turn upright, then come down slowly on their thrusters; one by one they anchor and fire blue-green beams up through the toxic storm, which clears in emerald and cyan rings over ocean and green land; the sun rises. About 15 seconds. |
| `surface` | (Redrawn in high detail 2026-12-24 and longer, surface/river.ts, hd.ts, valley.ts, spire.ts, shaders.ts; the film as first made is `surface-first`, gallery only; what follows describes it.) Surface Terraform (designer 2026-11-19; new look 2026-11-21: hard, gritty science fiction after Dune, Mass Effect and Homeworld, geological, not botanical), in the random pool. Goes on from 2.0 on the planet's surface: an ochre dust storm over a dark basalt valley; three brutalist spires (gunmetal tiers, radiator fins, amber strobes, heat shimmer) fire wide ion plumes, four more far off; the plumes carve a turbulent eye in the storm, cold sunlight breaks through in shafts; water fills the dark canyon beds and pools, the basalt turns wet and mineral-rich, mist on the valley floor; a slow, heavy pan, the spires venting vapour, while the Debrief slides in. Seen as a recon feed (thin visor lines, live telemetry); film grain, vignette, colour fringes. No plants or creatures. About 12.5 seconds. |
| `orbital` | (Redrawn in high detail 2026-12-24, same story and moments, the intro's capital ship for every Company; the film as first made is `orbital-first`, gallery only.) Orbital Claim (designer 2026-11-19), in the random pool. No terraforming: a corporate-military claim. From low orbit over the night side of the intro's planet a beacon beam in the Company's colour climbs from the liberated sector into space; the camera rises along it as the Company's Flagship (a lit solid in the Company's outline from the Vessel screen) glides in and locks its belly clamps on the beam with a flash; twelve relay satellites snap into a lattice and a hexagonal territory grid sweeps over the curve of the ground, "ASSET SECURED"; a slow orbital drift while the Debrief slides in. About 11.5 seconds. |
| `homecoming` | (Redrawn in high detail 2026-12-24 and since then longer, 21.5 s, with crystals of light instead of the salutes and a new last act, times.ts; what follows describes the first film; the film as first made is `homecoming-first`, gallery only.) Homecoming (designer 2026-11-27), in the random pool. Generic (any Company: the Company's colours, a plain hull): by the Company's home world the Flagship drops out of its jump (flash, streak, ring of particles); 14 escorts peel in on particle trails and form an honour guard; one salute burst per mission won on a tracer from the Flagship; the station's 24 ring lights come on; the Flagship comes to rest at the docking arm, the clamps lock (8.9 s); the escorts peel away. About 11.6 seconds. |
| `starchart` | (Redrawn in high detail 2026-12-24, same length and moments; the film as first made is `starchart-first`, gallery only.) Star Chart (designer 2026-11-27; made longer and bigger the same day: the longest victory film), in the random pool. Generic: a comet of the Company's light runs the Campaign's road and one star per mission won ignites with its tag, one companion per Threat column; streams draw the constellation and a star chart unfolds round it (rings, degrees, the Campaign's name); the stars pour their light into the middle and a new star is born (flash, rays, rings); the camera flies back through streaking stars onto a 3D spiral galaxy, the constellation marked on an arm; a wave of the Company's light crosses the galaxy and the core answers. About 21 seconds, Debrief at 18 s. |
| `sunforge` | (Redrawn in high detail 2026-12-24, same story and moments; the film as first made is `sunforge-first`, gallery only.) Sunforge (designer 2026-11-28: "spectacular ... Be ambitious"), in the random pool; the longest victory film and the only one in five acts. Generic: a blazing star, the Flagship in silhouette releases its construction swarm; the swarm builds a Goldberg shell of 362 hexagonal panels round the star, poles first, the light squeezed into beams through the last gaps; one keystone per mission won closes them (its tag beside it), total eclipse, two thrums in the dark; the seams ignite in the Company's colour pole to pole, polar jets erupt (white flash, shake, shock rings through the camera); the camera pulls back over the system, a beam lights one world per mission won and its orbit, a lattice of hexagons spreads across the system. About 27 seconds, Debrief at 23.5 s. |
| `voidseal` | (Redrawn in high detail 2026-12-24, same story and moments; the film as first made is `voidseal-first` in `FIRST_OUTROS`, gallery only.) Void Seal (designer 2026-12-05: "another spectacular end-of-campaign victory outro ... be ambitious"), in the random pool, five acts. Generic: the darkness that swallowed the Field is a void in space, a ragged dark cloud (baked once from warped noise) with no stars in it, the starlight round it bent into arcs (a real lens), its edge smouldering crimson; the Flagship (the intro's capital ship) glides in below it; one seal anchor per mission won strikes its edge (its tag beside it); threads of light run round the edge, then weave an uneven web of triangles over the dark (`netOf`: a Delaunay net of rim and scattered inner knots, each thread spun from a lit knot, none crossing); the web draws it closed in two pulls, the edge heats to white, the spinal lance charges and fires; the void collapses to a point, a held breath, the release (white flash, a ring of particles out through the camera, shake), every swallowed star comes back as the ring passes and a hidden nebula lights; a ring of light with a newborn star, one beacon per mission won. About 25.5 seconds, Debrief at 21.4 s. |
| `terraformer` | Terraformer 1.0, kept as it was to compare (gallery only). Bay doors, one pylon per mission won falls through the air, each hit sends a shock wave over the ground and turns it into a lit sector in the Company's colours; the sun rises. About 11.5 seconds. |

## The loss outros (designer 2026-11-24)

`LOSS_OUTROS` in `index.ts`; one is picked at random each time (`lossOutroFor`, `pickLossOutro` in
`loss/timeline.ts`). Generic: the same for every Company and Campaign (the Company lends only its
name and colours; a plain hull, no Company outline, no Campaign map), the same for a loss and a
concede (a few caption words differ, `stats.result`). One page for both, `LossOutro.tsx` (captions,
cues, "Tap twice to skip", the Debrief); captions and the card's accent a muted crimson
(`LOSS_ACCENT`, `.ou-loss` in outro.css).

| Outro | What it is |
| --- | --- |
| `signal` | (Redrawn in high detail 2026-12-24, same story and moments, `loss/signal/hd.ts`, `room.ts`, `shaders.ts`; the film before it is `signal-first`, gallery only; what follows describes it.) Signal Lost, about 10.4 s (`loss/signal/first.ts`): the Flagship's tactical display, a tilted sector of 61 hexes in the Company's colour; crimson swarms pour in and the hexes fall, outer ring first; the link fails and the display tears (slices, ghost, static, blackouts); the last beacon dies and the display collapses to a line, then a point; "NO SIGNAL", embers. |
| `withdrawal` | (Redrawn in high detail 2026-12-24, same story and moments; the film before it is `withdrawal-first`, gallery only.) Withdrawal, about 11 s (`loss/withdrawal/`): high orbit over the planet's night side; crimson veins (particle streams) spread and the Company's lights go out; twelve craft climb to the Flagship under fire, one is lost; the jump drive gathers light, a flash, the ship is gone; debris over the burning world. |

## What every outro is given (`types.ts`)

```
companyTheme    the Company's colours (themes.ts: placeholders the designer can change)
vesselId        the Company's id: picks the ship's outline
campaignStats   everything the Debrief shows, read from the finished game (stats.ts); `result` won / lost / conceded
onComplete      called when "RETURN TO COMMAND DECK" is pressed
```

## Files

```
index.ts                     the list of outros, and which Company gets which
types.ts                     OutroProps, CompanyTheme, CampaignStats
themes.ts                    each Company's colours (placeholders)
stats.ts                     the Debrief's numbers from the game state; made-up numbers for the preview
VictoryOutro.tsx             picks the Company's outro for a finished game; the preview
Debrief.tsx                  the Campaign Debrief card, shared by every outro
TerraformerVictoryOutro.tsx  Terraformer 1.0: canvas, captions, SKIP (kept as it was)
TerraformerVictoryOutro2.0.tsx  Terraformer 2.0: the same page with the 2.0 film
SurfaceTerraformOutro.tsx    Surface Terraform: the same page with the surface film
outro.css                    their looks (colours and shapes follow the chosen menu style, --bf-*)
terraformer/timeline.ts      when things happen (seconds); pylon places
terraformer/scene.ts         the film: camera, pylons, trails, plasma, hits
terraformer/globe.ts         space, the planet, its air, the sun
terraformer/sector.ts        the target sector: rifts, shock waves, grids, domes, lights
terraformer/hull.ts          the ship's belly per Company, bay doors, the lit hold
terraformer/pylon.ts         one pylon; soft light sprites
terraformer/view.ts          the camera and smooth tracks (2.0 uses it too, with hull.ts and pylon.ts's lights)
terraformer2/timeline.ts     2.0: when things happen (seconds)
terraformer2/scene.ts        2.0: the film: camera, the pylons' way out of the bay and down, beams, tags
terraformer2/rig.ts          2.0: one pylon, an atmospheric processor drawn as a lit solid
terraformer2/world.ts        2.0: the storm and the ground, cleared and changed point by point over time
terraformer2/globe.ts        2.0: space, the globe's edge, its air, the sun (1.0's globe without its ground)
surface/timeline.ts          Surface: when things happen (seconds)
surface/world.ts             Surface: the valley in km (spires, streams, pools, sun, moons), when water and the wet front reach each place, the projection
surface/layers.ts            Surface: the painted parallax layers (far ranges, valley floor, ridges, near rocks), barren and wet, the wet front passing over them; baked rock textures (fBm relief, strata)
surface/sky.ts               Surface: the cold sky, sun and moons, the dust-storm deck and its turbulent eye
surface/scene.ts             Surface: the film: camera pan, layers far to near dissolved in the air, brutalist spires, ion plumes, vapour, water, dust, mist, rain, light shafts, lens flare, grain
surface/telemetry.ts         Surface: the recon feed's readouts, worked out from the time alone
OrbitalClaimOutro.tsx        Orbital Claim: the same page with the orbital film
VictoryFilmOutro.tsx         Homecoming, Star Chart, Sunforge and Void Seal's page (the loss outros' page in the Company's colours; any number of acts)
victory/timeline.ts          the three films' seconds, the escorts, salutes, ring, stars, links, the constellation's shape; Sunforge's panels, keystones, jets, worlds
victory/homecoming/          Homecoming: times.ts the high-detail film's moments, hd.ts the film, hardlight.ts its crystals and shell, station.ts the wheel, hub and clamps as triangles, shaders.ts the home world and sky; first.ts the film as first made
victory/starchart/           hd.ts the high-detail film, shaders.ts its gas and galaxy; first.ts the film as first made: Star Chart: comet, stars and companions, links, star chart, new star, flight back, 3D galaxy, wave, marker
victory/forgeShell.ts        Sunforge: the Goldberg shell (dual of a subdivided icosahedron), the locking order, the keystones, the worlds' orbits (pure numbers)
victory/sunforge/            Sunforge: hd.ts the high-detail film, panels.ts the shell's panels as triangles, shaders.ts the star, panels and worlds; first.ts the film as first made: star, Flagship, swarm, panels in flight and locked, beams through the gaps, eclipse, ignition, jets, shock rings, the system, the lattice
hd/kit.ts                    what the high-detail outros share: a WebGL2 stage, the intro's detailed ship in other light, ribbons and dots of light, bloom, the camera's path; its detail levels and the picture at the screen's own resolution (`stage.frame`, `stage.show`; src/web/film/)
hd/shaders.ts, hd/choose.ts  their shared noise and finish; which film plays (the high-detail one, or the first where the graphics card cannot draw it)
victory/voidseal/index.ts    Void Seal: its two films (hd.ts, first.ts)
victory/voidseal/hd.ts       the high-detail film (designer 2026-12-24): ship, anchors, web, lance, wave, camera; shaders.ts its sky, nebula and finish
victory/voidseal/first.ts    the film as first made: the baked void and haze, lensed stars, embers, the Flagship, anchors, threads, the pull, lance, collapse, release, returning stars, nebula, the ring of light
LossOutro.tsx                the two loss outros' page (Signal Lost, Withdrawal)
loss/timeline.ts             both loss films' seconds, the random pick, the display's sectors, the craft
loss/kit.ts                  light sprites, grain, vignette, where the picture's middle goes once the card is in
loss/signal/                 Signal Lost (first.ts): the display, swarms, falls, the tear, the collapse
loss/withdrawal/             Withdrawal: hd.ts the high-detail film, shaders.ts the lost world and the wounds of the hull; first.ts the film before it
orbital/timeline.ts          Orbital: when things happen (seconds), up to the full grid; the first film's all
orbital/claim.ts             Orbital, the longer film: when things happen after the grid
orbital/towers.ts            Orbital, the longer film: what the Company builds, as triangles
orbital/hd.ts, shaders.ts    Orbital, the high-detail film: ship, clamps, beam, satellites, lattice, readouts; the ground with the grid on it (index.ts: which film plays)
orbital/globe.ts             Orbital: the intro's planet for a moving camera; the sector's place on it; points of the grid on the ground
orbital/flagship.ts          Orbital: the Company's Flagship as a lit solid, in its outline from the Vessel screen; the clamps, the thrusters
orbital/scene.ts             Orbital: the film as first made: camera, stars, sun, smoke and lightning, the beacon and its rings, the ship, the lock, satellites, lattice, the hexagonal grid, telemetry
```

Surface Terraform is drawn on one canvas in layers, each painted once (barren and wet) and moved
by the camera's slow sideways drift as much as its distance asks; the valley floor is drawn sheared,
so its near part moves more than its far part. Each layer is then dissolved into the air (dust, then
cold haze) as much as its distance asks. Every point of a layer knows the moment the wet front
reaches it, so any moment of the film can be drawn by itself. Its textures (rock relief and strata,
dust and mist bands, puffs of gas, film grain) are baked once from seeded noise. The recon feed is
plain page elements over the canvas, written each frame from `surface/telemetry.ts`.

## To add an outro

1. Write its component beside `TerraformerVictoryOutro.tsx`. It takes `OutroProps` and calls
   `onComplete` when the player is done. Give it "Tap twice to skip" (`SkipHint.tsx`) and the
   Debrief (`Debrief.tsx`).
2. List it in `OUTROS` (`index.ts`).
3. When the designer says which Company it belongs to, add the line to `OUTRO_OF_COMPANY`.
4. Animations gallery 
   (designer 2026-12-01, a standing rule): add it to `src/web/briefing/gallery.ts` with a one-line note, then `npm run build:gallery -- <its id>` for its three preview pictures (`art/gallery/`). `tests/unit/gallery.test.ts` fails until both are done.

The Debrief's numbers (`stats.ts`): the engine's own score and lines, the missions won, the
Modules held, and the game's statistics, counted by the engine as the game is played
(`GameStats` in `src/engine/events.ts`): Overloads, Module runs, units destroyed, Flares and
Sleepers triggered, Gyros drained. A statistics and achievements page will use them later.

Sound: most films have a score, background and effects (`../filmSound.ts`; Star Chart not yet). `../briefing/soundHooks.ts` holds empty functions already called
at the right moments (`playBayDoorsOpen`, `playReentryStreak`, `playTerraformShockwave`,
`playVictoryResolve`, for 2.0 `playRetroThrust`, for Surface Terraform `playSpireIgnition` (once
per spire; the far beams are silent), `playAtmosphereClear`, `playWaterFlow` and `playVictoryResolve`,
for Orbital Claim `playSkyBeamFire`, `playOrbitalLock`, `playGridSweep` and `playVictoryResolve`);
fill them in when there are audio files. Homecoming's and Star Chart's hooks are wired to audio batch 4 names (`playJumpArrival`, `playEscortFlyby`,
`playSaluteBurst`, `playDockingClamp`, `playStarIgnite`, `playConstellationLink`, `playStarChartUnfold`, `playStarChartNova`, `playStarChartAscend`, `playStarChartWave`).
Sunforge's to audio batch 5 (`playSunforgeSwarm`, `playSunforgeShell`, `playSunforgeKeystone`, `playSunforgeEclipse`,
`playSunforgeThrum`, `playSunforgeIgnite`, `playSunforgeJets`, `playSunforgeRelay`, `playSunforgeLattice`).
Void Seal's to audio batch 7 (`playVoidDrone`, `playSealAnchorLaunch`, `playSealAnchorStrike`, `playSealWeave`,
`playSealThrum`, `playSealLanceCharge`, `playSealLanceFire`, `playVoidCollapse`, `playVoidRelease`, `playStarlightReturn`).
The loss outros' hooks are already wired to audio batch 3
names (`docs/audio-hooks.md`) and end with `playDefeatResolve` (`sfx-mission-lost`).

To look at an outro without playing a Campaign: the Animations gallery (clapperboard button beside
Features on the Command Deck), sections "Campaign victory outros" and "Campaign loss outros" (sample numbers).
