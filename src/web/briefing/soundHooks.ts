/**
 * Sound hooks of the command briefing, the intro and the Threat screen.
 *
 * Designer 2026-11-22: the first sounds are in (sound.ts, docs/audio-hooks.md): select / confirm
 * play "tap", back "back", an information card "popup", the win banners "mission-complete". The
 * rest are still silent.
 *
 * Each function here is a place already called at the right moment (hover, select, confirm, step
 * change, chips, Threat, launch, the intro's engines, the outros' and celebrations' acts). To give
 * one a sound, put the file in art/ (docs/audio-hooks.md), run `npm run build:audio` and write
 * `sfx("<name>")` in its body.
 *
 * Nothing else has to change: the buttons and transitions already call these.
 */

import { filmLevel } from "../filmSound.js";
import { sfx } from "../sound.js";

/** An effect of a film, as loud as its mix says (filmSound.ts). */
const fx = (name: string, db = 0): void => sfx(name, { volume: filmLevel(name) * 10 ** (db / 20), film: true });
/** The same sound in a mission's celebration: the Soundbooth's changes count there, never in the intros and outros. */
const cel = (name: string, db = 0): void => sfx(name, { volume: filmLevel(name) * 10 ** (db / 20) });
/** Deep bass under a celebration's blow (designer 2026-12-25: "in tasteful amounts"): once at each great moment, never on every small hit. */
const drop = (db = 0): void => cel("deep-drop", db);
const boom = (db = 0): void => cel("deep-boom", db);

/** The high-detail wins and Salvage milestones (celebrate/hd/): their films name the sounds themselves; `db`: louder or quieter than the sound's own level. */
export function playCelebrationSound(name: string, db = 0): void {
  cel(name, db);
}

/** The pointer moved onto a button or a card. */
export function playHover(): void {}
/** A card, unit, mission or tab was chosen. */
export function playSelect(): void {
  sfx("tap");
}
/** A step was confirmed (Campaign, Vessel, Modules, Threat). */
export function playConfirm(): void {
  sfx("tap");
}
/** Back one step, or a pop-up closed. */
export function playBack(): void {
  sfx("back");
}
/** The screen changes from one step to the next. */
export function playTransition(): void {}
/** The logo gate closes: `shut`, seconds until its doors meet (the sound begins at that touch, no whoosh before it). */
export function playGate(shut: number): void {
  sfx("gate", { delay: shut });
}
/** A unit's information card opened. */
export function playOpenInfo(): void {
  sfx("popup");
}
/** An expansion chip was plugged in / pulled out. */
export function playChipIn(): void {
  sfx("chip-in");
}
export function playChipOut(): void {
  sfx("chip-out");
}
/** A Threat column was added: `level` is the new Threat Level, 1 to 4 (louder as it rises). */
export function playThreatUp(level: number): void {
  sfx("threat-up", { volume: Math.min(1, 0.6 + 0.12 * level) });
}
/** A Threat column was removed. */
export function playThreatDown(_level: number): void {
  sfx("threat-down");
}
/** LAUNCH COMMAND SEQUENCE was pressed. */
export function playLaunch(): void {}
/** The capital ship intro (designer 2026-12-24; its score and engine hum: filmSound.ts): the drives light. */
export function playEnginesIgnite(): void {
  fx("intro-ignite");
}
/** The intro's brackets lock onto the planet: a soft, rising scan, never an alarm (designer 2026-12-24). */
export function playOrbitLock(): void {
  fx("orbit-lock");
}
/** The capital ship intro: the ship burns away. */
export function playIntroBurn(): void {
  fx("intro-burn");
}
/** The short fly-by of a returning player. */
export function playFlyBy(): void {}

/**
 * The outros (designer 2026-11-16; src/web/outro/). Silent like the rest: empty places called at
 * the right moments of the film, for real audio files later.
 */
/** Terraformer outro, Act 1: the bay doors in the ship's belly start to slide open. */
export function playBayDoorsOpen(): void {
  fx("bay-doors");
}
/** Terraformer outro, Act 2: the pylons meet the air and begin to burn (2.0: they reach the upper air and open their wings a little). */
export function playReentryStreak(): void {
  fx("reentry-streak");
}
/** Terraformer outro, Act 3: a pylon hits and its shock wave goes out (2.0: a pylon has anchored and fires its beam). `index` 0 = the first; `of` = how many pylons. */
export function playTerraformShockwave(_index: number, _of: number): void {
  fx("terraform-shockwave");
}
/** Terraformer outro, Act 4: the sun comes over the edge; the Debrief follows. (Surface Terraform: the living world settles, Act 4.) */
export function playVictoryResolve(): void {}
/** Terraformer 2.0, Act 1: a pylon's braking thrusters light. `index` 0 = the first; `of` = how many pylons. (2.0 also calls the four above: doors, entering the air, each anchor lock with its beam, the sunrise.) */
export function playRetroThrust(_index: number, _of: number): void {
  fx("retro-thrust");
}
/**
 * Surface Terraform (designer 2026-11-19), on the planet's surface. (It also calls playVictoryResolve
 * as the living world settles in Act 4.)
 */
/** Act 1: a spire's radiator wings have opened and it fires its beam into the storm. Called once for each of the three spires. */
export function playSpireIgnition(): void {
  fx("spire-ignition");
}
/** Act 2: the clear-sky vortex starts to turn and open the storm clouds. */
export function playAtmosphereClear(): void {
  fx("atmosphere-clear");
}
/** Act 3: water starts to run down the dry canyon beds from the spires' feet. */
export function playWaterFlow(): void {
  fx("water-flow");
}
/**
 * Orbital Claim (designer 2026-11-19), the Company claims the sector from orbit. (It also calls
 * playVictoryResolve as the camera settles into its vigil, Act 4.)
 */
/** Act 1: the beacon beam fires from the liberated sector and climbs into space. */
export function playSkyBeamFire(): void {
  fx("sky-beam");
}
/** Act 2: the Flagship glides in over the beam. */
export function playFlagshipArrive(): void {
  fx("flagship-arrive");
}
/** Act 3: a relay satellite snaps into the lattice (12 of them, 0.075 s apart). */
export function playSatSnap(): void {
  fx("sat-snap");
}
/** Act 3: "ASSET SECURED". */
export function playAssetSecured(): void {
  fx("asset-secured");
}
/** Act 2: the Flagship's belly clamps lock on the beam with a flash: the orbital tether. */
export function playOrbitalLock(): void {
  fx("orbital-lock");
}
/** Act 3: the hexagonal territory grid sweeps out over the region. */
export function playGridSweep(): void {
  fx("grid-sweep");
}
/** Star Chart, the ship's jump (outro/victory/starchart/leap.ts): her drive charges (1.8 s); she jumps; she drops out of it. */
export function playChartCharge(): void {
  fx("chart-charge");
}
export function playChartJump(): void {
  fx("chart-jump");
}
export function playChartReturn(): void {
  fx("chart-return");
}
/** Surface Terraform, the longer film (outro/surface/river.ts): the camera sets off down the river (4.6 s); the canyon opens on the sea. */
export function playRiverFlight(): void {
  fx("river-flight");
}
export function playRiverSea(): void {
  fx("river-sea");
}
/** The cargo lifters pass low over the camera (1.4 s after the sound starts); a bridge's two halves meet over the river. */
export function playLifterPass(): void {
  fx("lifter-pass");
}
export function playBridgeLock(): void {
  fx("bridge-lock");
}
/** The capital ship comes down over the new sea. */
export function playShipDescend(): void {
  fx("ship-descend");
}
/** Terraformer 2.0, the longer film (outro/terraformer2/dawn.ts): the sun breaks over the edge; the wave of living land runs round the world (5.4 s). */
export function playWorldDawn(): void {
  fx("world-dawn");
}
export function playWorldWave(): void {
  fx("world-wave");
}
/** Orbital Claim, the longer film (outro/orbital/claim.ts): the towers rise (3.8 s), one beacon per mission won, the sun comes up. */
export function playClaimBuild(): void {
  fx("claim-build");
}
export function playClaimBeacon(_index: number, _of: number): void {
  fx("claim-beacon");
}
export function playClaimDawn(): void {
  fx("claim-dawn");
}
/**
 * The loss outros (designer 2026-11-24; src/web/outro/LossOutro.tsx): a lost or conceded game, one of
 * the two at random. Both end with playDefeatResolve. The names are audio batch 3 (docs/audio-hooks.md):
 * each plays nothing until its file is uploaded.
 */
/** Signal Lost, Act 1: the hostile swarms start to pour in over the tactical display. */
export function playHostileSurge(): void {
  fx("hostile-surge");
}
/** Signal Lost, Acts 1-2: a ring of sectors starts to fall, the outer one first. */
export function playSectorFall(): void {
  fx("sector-fall");
}
/** Signal Lost, Act 2: the command link starts to fail; the display tears and crackles with static. */
export function playSignalGlitch(): void {
  fx("signal-glitch");
}
/** Signal Lost, Act 3: the last beacon in the middle of the display flares and goes dark. */
export function playBeaconLost(): void {
  fx("beacon-lost");
}
/** Signal Lost, Act 3: the display collapses to a line, then a point, like an old screen switched off. */
export function playScreenCollapse(): void {
  fx("screen-off");
}
/** Withdrawal, Act 1: the enemy's veins start to spread over the planet's night side (a low rumble). */
export function playSectorOverrun(): void {
  fx("overrun");
}
/** Withdrawal, Act 2: the evacuation craft lift off from the surface. */
export function playEvacLaunch(): void {
  fx("evac-launch");
}
/** Withdrawal, Act 2: hostile fire hits one evacuation craft on its way up. */
export function playCraftLost(): void {
  fx("craft-lost");
}
/** Withdrawal (reworked 2026-12-01): a siege lance from the ground burns into the Flagship's hull (Acts 1-2, three of them). */
export function playSiegeLance(): void {
  fx("siege-lance");
}
/** Withdrawal: one seeker bolt of a swarm slams into the hull (several in a row, a few tenths of a second apart). */
export function playHullImpact(): void {
  fx("hull-impact");
}
/** Withdrawal, Act 3: the heaviest lance breaches the hull amidships and a chain of explosions runs along it. */
export function playHullBreach(): void {
  fx("hull-breach");
}
/** Withdrawal, Act 3: the Flagship's jump drive starts to gather light at the prow. */
export function playJumpCharge(): void {
  fx("jump-charge");
}
/** Withdrawal, Act 3: the jump: a white flash and the ship is gone. */
export function playJumpFlash(): void {
  fx("jump");
}
/** Both loss outros, Act 4: the last sombre chord before the Debrief (batch 2's mission-lost). Also their still picture (reduced motion, Instant). */
export function playDefeatResolve(): void {
  sfx("mission-lost", { film: true });
}

/**
 * Homecoming and Star Chart (designer 2026-11-27), two more victory outros. Both end with
 * playVictoryResolve, like the other victory outros. The names are audio batch 4 (docs/audio-hooks.md):
 * each plays as soon as its file is uploaded.
 */
export function playJumpArrival(): void {
  fx("jump-arrival");
}
/** Homecoming: the Flagship passes the camera as she comes out of the jump. */
export function playHomeShipPass(): void {
  fx("home-ship-pass");
}
export function playEscortFlyby(): void {
  fx("escort-flyby");
}
/** One salute burst per mission won (index of of). */
export function playSaluteBurst(_index: number, _of: number): void {
  sfx("salute-burst");
}
/** Homecoming, the longer film (outro/victory/homecoming/times.ts): the escorts spiral round the Flagship. */
export function playEscortSpiral(): void {
  fx("escort-spiral");
}
/** A stream of light leaves the home world for mission index of of, and 1.5 s later it builds a length of the ring (playHomeCrystal: its pieces touch). */
export function playHomeStream(_index: number, _of: number): void {
  fx("home-stream");
}
export function playHomeCrystal(_index: number, _of: number): void {
  fx("home-crystal");
}
/** The shell of energy cells closes round the station (2.1 s), then beats: a wave of light runs over the world. */
export function playHomeShell(): void {
  fx("home-shell");
}
export function playHomeWave(): void {
  fx("home-wave");
}
export function playDockingClamp(): void {
  fx("dock-clamp");
}
/** One star per mission won ignites (index of of). */
export function playStarIgnite(_index: number, _of: number): void {
  fx("star-ignite");
}
export function playConstellationLink(): void {
  fx("constellation-link");
}
/** Star Chart, Act 3: the camera flies far back through the stars to the galaxy. */
export function playStarChartAscend(): void {
  fx("chart-ascend");
}
/** Star Chart, Act 2: the star chart's rings unfold round the constellation (designer 2026-11-27, the longer Star Chart). */
export function playStarChartUnfold(): void {
  fx("chart-unfold");
}
/** Star Chart, Act 3: the new star is born in the constellation's middle (flash, rays, shock ring). */
export function playStarChartNova(): void {
  fx("star-nova");
}
/** Star Chart, Act 4: the wave of the Company's light crosses the galaxy; the core answers with a flare. */
export function playStarChartWave(): void {
  fx("galaxy-wave");
}
/** Sunforge, Act 1 (designer 2026-11-28): the Flagship's bay opens and the construction swarm streams out to the star. */
export function playSunforgeSwarm(): void {
  fx("forge-swarm");
}
/** Sunforge, Act 2: the shell's panels start flying in and locking (one long sound for the whole assembly). */
export function playSunforgeShell(): void {
  fx("forge-shell");
}
/** Sunforge, Act 3: one keystone per mission won lands in the last gaps (index of of): a deep drop at the moment it touches the shell. */
export function playSunforgeKeystone(_index: number, _of: number): void {
  fx("forge-keystone");
}
/** Sunforge, Act 3: the last light goes out: total eclipse. */
export function playSunforgeEclipse(): void {
  fx("forge-eclipse");
}
/** Sunforge, Act 3: the shell thrums in the dark (twice: index 0, 1). */
export function playSunforgeThrum(_index: number): void {
  fx("forge-thrum");
}
/** Sunforge, Act 4: the seams ignite in the Company's colour from pole to pole. */
export function playSunforgeIgnite(): void {
  fx("forge-ignite");
}
/** Sunforge, Act 4: the polar jets erupt (white flash, shake, the shock ring). The film's big moment. */
export function playSunforgeJets(): void {
  fx("forge-jets");
}
/** Sunforge, Act 5: a beam from the shell reaches one world per mission won (index of of). */
export function playSunforgeRelay(_index: number, _of: number): void {
  fx("forge-relay");
}
/** Sunforge, Act 5: the lattice of the Company's light spreads across the system. */
export function playSunforgeLattice(): void {
  fx("forge-lattice");
}
/** Void Seal, Act 1 (designer 2026-12-05): the void's low drone as the film opens on the dark. */
export function playVoidDrone(): void {
  fx("void-drone");
}
/** Void Seal, Act 1 (designer 2026-12-24): the Flagship glides past the camera. */
export function playVoidShipPass(): void {
  fx("voidseal-ship-pass");
}
/** Void Seal, Act 3: the threads leave the rim and weave across the void. */
export function playSealWeb(): void {
  fx("seal-weave-web");
}
/** Void Seal, Act 4: one beacon of the seal lights (one per mission won). */
export function playSealBeacon(): void {
  fx("seal-beacon");
}
/** Void Seal, Act 2: one seal anchor per mission won leaves the Flagship's spine (index of of). */
export function playSealAnchorLaunch(_index: number, _of: number): void {
  fx("seal-anchor-launch");
}
/** Void Seal, Act 2: an anchor strikes the void's smouldering edge (index of of). */
export function playSealAnchorStrike(_index: number, _of: number): void {
  fx("seal-anchor-strike");
}
/** Void Seal, Act 2: threads of light start running from anchor to anchor (one long sound for the whole weave). */
export function playSealWeave(): void {
  fx("seal-weave");
}
/** Void Seal, Act 3: the net pulls the void closed (twice: index 0, 1). */
export function playSealThrum(_index: number): void {
  fx("seal-thrum");
}
/** Void Seal, Act 3: the spinal lance charges at the bow. */
export function playSealLanceCharge(): void {
  fx("seal-lance-charge");
}
/** Void Seal, Act 4: the spinal lance fires into the void. */
export function playSealLanceFire(): void {
  fx("seal-lance-fire");
}
/** Void Seal, Act 4: the void collapses to a point; then silence (the held breath). */
export function playVoidCollapse(): void {
  fx("void-collapse");
}
/** Void Seal, Act 4: the release: the white flash and the ring of light out through the camera. The film's big moment. */
export function playVoidRelease(): void {
  fx("void-release");
}
/** Void Seal, Act 4: every swallowed star comes back as the ring passes (a shimmer). */
export function playStarlightReturn(): void {
  fx("starlight-return");
}
/**
 * Mission celebrations (designer 2026-11-20, src/web/celebrate/). The kill, Alpha Down: the last
 * required Omega unit is destroyed. The kills' sounds (2026-12-25) are sounds already approved in the
 * game and the outros, used again; `db`: louder or quieter than there.
 */
/** Kill, Act 1: the targeting brackets close in and lock on the unit. */
export function playTargetLock(): void {
  cel("sat-snap", -3);
}
/** Beta Breach and the Gamma kills: all light is drawn into a point, just before the blast. */
export function playImplosion(): void {
  cel("void-collapse");
}
/** Kill, Act 2: the unit bursts into shards with a shock ring. */
export function playOmegaBreak(): void {
  cel("hull-breach", -4);
  drop();
}
/** Kill, Act 3: the count beside the Wreck goes up to the objective's number ("6 / 6"). Also the still picture (reduced motion, Instant). No voice (designer 2026-12-25). */
export function playKillConfirmed(): void {
  cel("count-lock");
}
/** Alpha Purge: the pillar of light fires up from the crushed unit (the cage's lock is playTargetLock). */
export function playPurgeBeam(): void {
  cel("sky-beam", 1);
  drop();
}
/** Rail Strike (Alpha): the coils along the sight line charge, one after another. */
export function playRailCharge(): void {
  cel("forge-thrum", -3);
}
/** Rail Strike: the slug is fired (bullet time). */
export function playRailFire(): void {
  cel("seal-lance-fire");
}
/** Rail Strike: the slug strikes and blows the unit out through its far side. */
export function playRailImpact(): void {
  cel("hull-breach", -3);
  drop();
}
/** Alpha Erased: the scan bar sweeps the unit. */
export function playEraseScan(): void {
  cel("grid-sweep", -2);
}
/** Alpha Erased: the unit's particles are unravelled on the wind. */
export function playEraseUnravel(): void {
  cel("starlight-return", 3);
  drop(-4);
}
/** Burnout (Alpha): heat creeps into the unit from its corners. */
export function playBurnoutHeat(): void {
  cel("spire-ignition");
}
/** Burnout: one of three surges through the unit (index 0, 1, 2), each stronger. */
export function playBurnoutSurge(index: number): void {
  cel("forge-thrum", -5 + 2.5 * index);
}
/** Burnout: the core blows out upwards in a fountain of sparks. */
export function playBurnoutBlow(): void {
  cel("forge-ignite", 3);
  drop();
}
/** Tether Rip (Alpha): a harpoon bites into a corner of the tile (index 0, 1, 2). */
export function playTetherHook(_index: number): void {
  cel("hull-impact", -4);
}
/** Tether Rip: the three tethers pull taut and thrum. */
export function playTetherStrain(): void {
  cel("seal-thrum");
}
/** Tether Rip: the tile is torn into three pieces. */
export function playTetherRip(): void {
  cel("hull-breach", -3);
  drop();
}
/** Beta Breach, Act 2: one of the Beta's three surges against the lock (index 0, 1, 2). */
export function playBetaSurge(index: number): void {
  cel("seal-thrum", -5 + 2.5 * index);
}
/** Beta Breach, Act 3: the core breaches, white-out and fireball. */
export function playBetaDetonation(): void {
  cel("void-release", -3);
  cel("terraform-shockwave");
  boom();
}
/** Barrage (Beta): one shell of the barrage lands (index of count). */
export function playBarrageShell(index: number, of: number): void {
  void index;
  void of;
  cel("hull-impact", -2);
}
/** Barrage: the Beta's shield breaks under the shells. */
export function playShieldBreak(): void {
  cel("terraform-shockwave", 2);
  sfx("shield-block");
  drop(-3);
}
/** Barrage: the lance of light falls from orbit and strikes. */
export function playOrbitalLance(): void {
  cel("siege-lance", -1);
  boom();
}
/** Cryo Shatter (Beta): the emitters fire and frost grows over the Beta. */
export function playCryoFreeze(): void {
  cel("atmosphere-clear");
}
/** Cryo Shatter: the frozen Beta cracks (index 0, 1). */
export function playIceCrack(index: number): void {
  void index;
  cel("forge-keystone", -2);
}
/** Cryo Shatter: the ice shatters, the frost wave and mist roll out. */
export function playIceShatter(): void {
  cel("terraform-shockwave", 3);
  cel("starlight-return");
  boom();
}
/** Event Horizon (Gamma), Act 2: the Gamma collapses into a black sphere and starts to pull. */
export function playGammaCollapse(): void {
  cel("void-drone", 3);
}
/** Event Horizon, Act 3: the singularity snaps to a point, then a jet of light fires up and a shock wave flips the sectors. */
export function playGammaJet(): void {
  cel("void-release", -2);
  boom();
}
/** Event Horizon, Act 4: one lifted sector drops back onto the board (index of count). */
export function playSectorLand(index: number, of: number): void {
  void index;
  void of;
  cel("mecha-land", -3);
}
/** Field Array (Gamma), Act 1: the sectors of the Field light up, ring by ring towards the Gamma. */
export function playArrayArm(): void {
  cel("claim-build", -4);
}
/** Field Array, Act 2: the lattice of beams closes on the Gamma and its shield breaks. */
export function playLatticeLock(): void {
  cel("sky-beam");
}
/** Field Array, Act 3: the beams cut the Gamma's column into slices. */
export function playGammaCut(): void {
  cel("seal-lance-fire", -2);
}
/** Dimensional Shatter (Gamma), Act 1: after the frozen moment, the Gamma's core goes critical and the tremor starts. */
export function playBossCoreCritical(): void {
  cel("hostile-surge");
}
/** Dimensional Shatter, Act 2: the tile bursts into shards and time slows. */
export function playSlowMoShatter(): void {
  cel("hull-breach", -2);
  drop(-2);
}
/** Dimensional Shatter, Act 2: the rift tears open under the shards. */
export function playDimensionalRift(): void {
  cel("void-drone", 2);
}
/** Dimensional Shatter, Act 3: time snaps back, the core implodes and the shock wave crosses the Field. */
export function playCataclysmShockwave(): void {
  cel("void-release", -1);
  boom();
}
/** Dimensional Shatter, Act 4: the wave has passed; the sector is clear. */
export function playSectorPurified(): void {
  cel("starlight-return", 2);
}
/** The win, Mission Complete: the mission is won (8.2). */
/** Win: a Trophy that came in with the winning answer lands in the Mission bar. */
export function playTrophyLand(): void {}
/** Win, Act 2: the energy sweep crosses the Field. */
export function playWinSweep(): void {}
/** Win, Act 3: MISSION COMPLETE slams in. Also the still picture (reduced motion, Instant). */
export function playMissionComplete(): void {
  sfx("mission-complete");
}

/** Perimeter Sweep (win), Act 1: one of the Mission bar's cells ignites (index of count), a harmonic chime. */
export function onTrophyCellIgnite(index: number, of: number): void {
  void index;
  void of;
}
/** Perimeter Sweep, Act 1: the last cell overcharges and bursts. */
export function onMissionBarBurst(): void {}
/** Perimeter Sweep, Act 2: the ring of energy sweeps out over the Field. */
export function onVictoryWave(): void {}
/** Perimeter Sweep, Act 3: MISSION COMPLETE slams in. Also its still picture (reduced motion, Instant). */
export function onVictoryBannerSlam(): void {
  sfx("mission-complete");
}
/** Perimeter Sweep, Act 3: a stamped badge lands (index of count). */
export function onBadgeDrop(index: number, of: number): void {
  void index;
  void of;
}
/** Perimeter Sweep and Sector Flip, Act 4: the overlay fades into the Upgrade sheet (or the next screen). */
export function onUpgradeSheetOpen(): void {}
/** Sector Flip (win), Act 1: the last Trophy cell pulses and locks in. */
export function onAltWinTrophyLock(): void {}
/** Sector Flip, Act 2: a sector lifts off the board (index of count). */
export function onSectorLift(index: number, of: number): void {
  void index;
  void of;
}
/** Sector Flip, Act 2: a sector slams back down (index of count). */
export function onSectorSlam(index: number, of: number): void {
  void index;
  void of;
}
/** Sector Flip, Act 3: the Debrief card enters. Also its still picture (reduced motion, Instant). */
export function onAltWinDebrief(): void {
  sfx("mission-complete");
}
/** Chain Surge (win), Act 1: the bolt from the Mission bar strikes the first sector. */
export function onSurgeStrike(): void {}
/** Chain Surge, Act 2: the surge leaps into a sector (index of count; several may come close together). */
export function onSurgeLeap(index: number, of: number): void {
  void index;
  void of;
}
/** Chain Surge, Act 3: the charge climbs back to the Mission bar, which turns gold. */
export function onSurgeUplink(): void {}
/** Beacon Spiral (win), Act 2: a beam strikes a sector (index of count, the edge of the Field first). */
export function onBeaconStrike(index: number, of: number): void {
  void index;
  void of;
}
/** Beacon Spiral, Act 3: the pillar of light fires up from the middle of the Field. */
export function onBeaconPillar(): void {}
/** Resonance (win), Act 1: the drop of light falls from the Mission bar. */
export function onResonanceDrop(): void {}
/** Resonance, Act 2: a drop splashes into the Field (index 0 the first, 1 the answering drop). */
export function onResonanceSplash(index: number): void {
  void index;
}
/** Resonance, Act 3: the whole Field rings, one beat (index of count, louder each time). */
export function onResonancePulse(index: number, of: number): void {
  void index;
  void of;
}
/** Resonance, Act 3: the Field locks flat and the lattice lights. */
export function onResonanceLock(): void {}
/** Murmuration (win), Act 1: the drones pour out of the Mission bar. */
export function onSwarmRelease(): void {}
/** Murmuration, Act 2: the swarm claims a sector (index of count). */
export function onSwarmClaim(index: number, of: number): void {
  void index;
  void of;
}
/** Murmuration, Act 3: the drones form the emblem and it flares. */
export function onSwarmForm(): void {}
/** Murmuration, Act 4: the emblem bursts. */
export function onSwarmBurst(): void {}

/** Salvage: the fifth Power Node ignites (Grid Online). */
export function playGridOnline(): void {}
/** Salvage: the beams reach the other Cleared sectors (Sector Lock). */
export function playClearedLink(): void {}
/** Salvage: the three Cleared sectors lock (Sector Lock). */
export function playSectorLock(): void {}
/** Fusion Ignition: a confinement ring gathers round the Power Node (index 0-2). */
export function playFusionRing(index: number): void {
  void index;
}
/** Fusion Ignition: the node ignites into a small sun. */
export function playFusionIgnite(): void {}
/** Fusion Ignition: the fifth star closes the ring. */
export function playFusionStar(): void {}
/** Charge Cascade: a charge cell lights (index 0-3: the Power Nodes already taken). */
export function playCascadeCell(index: number): void {
  void index;
}
/** Charge Cascade: the fifth cell locks and the cells flare one by one. */
export function playCascadeLock(): void {}
/** Charge Cascade: the cells discharge into the sector. */
export function playCascadeDischarge(): void {}
/** Claim Markers: the claim stake strikes the sector. */
export function playClaimStake(): void {}
/** Claim Markers: an arch reaches another Cleared sector and its marker wakes (index 0, 1). */
export function playClaimLink(index: number): void {
  void index;
}
/** Claim Markers: the three claims lock together. */
export function playClaimLock(): void {}
/** Terrain Survey: the ping. */
export function playSurveyPing(): void {}
/** Terrain Survey: the sweep passes a Cleared sector and it answers (index: which pass, 0 or 1). */
export function playSurveyBlip(index: number): void {
  void index;
}
/** Terrain Survey: brackets snap round the three Cleared sectors. */
export function playSurveyLock(): void {}
/** Mirror Relay (5th Power Node, designer 2026-12-06), Act 1: a relay mirror unfolds over the crystal (index 0-3; audio batch 9 "relay-mirror"). */
export function playRelayMirror(index: number): void {
  sfx("relay-mirror", { volume: 0.75 + 0.08 * index });
}
/** Mirror Relay, Act 2: the lance of light from orbit strikes the crystal, which charges (audio batch 9 "relay-charge"). */
export function playRelayCharge(): void {
  sfx("relay-charge");
}
/** Mirror Relay, Act 3: the beam bounces off a mirror (index 0-3, rising; audio batch 9 "relay-bounce"). */
export function playRelayBounce(index: number): void {
  sfx("relay-bounce", { volume: 0.7 + 0.1 * index });
}
/** Mirror Relay, Act 3-4: the star closes at the crystal and it blooms (audio batch 9 "relay-lock"). */
export function playRelayLock(): void {
  sfx("relay-lock");
}
/** Hardlight Pyramid (3rd Cleared sector, designer 2026-12-06), Act 1: a pylon rises from a Cleared sector (index 0-2; audio batch 9 "pyramid-pylon"). */
export function playPyramidPylon(index: number): void {
  sfx("pyramid-pylon", { volume: 0.8 + 0.1 * index });
}
/** Hardlight Pyramid, Act 2: a beam leaves a pylon's tip for the next (index 0-2; audio batch 9 "pyramid-link"). */
export function playPyramidLink(index: number): void {
  sfx("pyramid-link", { volume: 0.75 + 0.1 * index });
}
/** Hardlight Pyramid, Act 2-3: the beams climb to the apex and the faces fill with hard light (audio batch 9 "pyramid-rise"). */
export function playPyramidRise(): void {
  sfx("pyramid-rise");
}
/** Hardlight Pyramid, Act 4: the pyramid locks, the apex fires up off the page (audio batch 9 "pyramid-lock"). */
export function playPyramidLock(): void {
  sfx("pyramid-lock");
}

/** Singularity (win), Act 1: a cell of the Mission bar sends its thread of light into the Field (index of count). */
export function onSingularityFeed(index: number, of: number): void {
  void index;
  void of;
}
/** Singularity, Act 2: the board starts to fall into the well. */
export function onSingularityPull(): void {}
/** Singularity, Act 3: the nova; the tiles are flung back and the bar turns gold. */
export function onSingularityNova(): void {}
/** Armillary (win), Act 1: an orb leaves the Mission bar to draw its ring (index of count). */
export function onArmillaryLaunch(index: number, of: number): void {
  void index;
  void of;
}
/** Armillary, Act 2: the three rings start to tumble through the Field. */
export function onArmillarySpin(): void {}
/** Armillary, Act 3: the rings lock as one halo and the bar turns gold. */
export function onArmillaryLock(): void {}
/** Aurora (win), Act 1: night falls and the first curtain unfurls. */
export function onAuroraRise(): void {}
/** Aurora, Act 2: a curtain of light begins to fold down across the Field (index of count). */
export function onAuroraCurtain(index: number, of: number): void {
  void index;
  void of;
}
/** Aurora, Act 3: the rays meet in the crown and the bar turns gold. */
export function onAuroraCrown(): void {}
/** Circuit Trace (win), Act 1: the pulse from the Mission bar strikes the board's corner. */
export function onCircuitEntry(): void {}
/** Circuit Trace, Act 2: a sector's last edge closes and it powers up (index of count, in order). */
export function onCircuitPower(index: number, of: number): void {
  void index;
  void of;
}
/** Circuit Trace, Act 3: the whole circuit locks gold. */
export function onCircuitLock(): void {}
/** Flyover (win), Act 1: the Flagship's engines swell beyond the edge of the Field (audio batch 8 "flyover-approach"). */
export function onFlyoverApproach(): void {
  sfx("flyover-approach");
}
/** Flyover, Act 2: the Flagship roars in low over the board (audio batch 8 "flyover-pass"). */
export function onFlyoverPass(): void {
  sfx("flyover-pass");
}
/** Flyover, Act 2: a volley of salute flares leaves its flanks (index of count; audio batch 8 "flyover-salute"). */
export function onFlyoverSalute(index: number, of: number): void {
  void of;
  sfx("flyover-salute", { volume: index === 0 ? 1 : 0.8 });
}
/** Flyover, Act 3: it pulls up and the boom runs over the board (audio batch 8 "flyover-boom"). */
export function onFlyoverBoom(): void {
  sfx("flyover-boom");
}
/** Flyover, Act 3: it crosses the Mission bar, which turns gold (audio batch 8 "flyover-bar"). */
export function onFlyoverBar(): void {
  sfx("flyover-bar");
}
