/**
 * The Animations gallery (designer 2026-12-01): every intro, outro and mission celebration of the
 * game on one page of the Command Deck, beside Features, each with a small moving preview, played
 * full screen when pressed and back to the gallery when it ends (AnimationsPage.tsx).
 *
 * STANDING RULE (designer 2026-12-01): every new animation goes into this list the round it is made
 * (a new intro style, outro, kill, win, Salvage milestone, or any other film of its own), with its
 * preview pictures (`npm run build:gallery`, scripts/build-gallery.mjs). tests/unit/gallery.test.ts
 * fails when an intro style, an outro or a celebration piece is missing here or has no pictures.
 *
 * Screen only: nothing here is a rule of the game.
 */

import { FIRST_OUTROS, LOSS_OUTROS, OUTROS, VICTORY_POOL } from "../outro/index.js";
import { FIRST, KILL_PIECES, SALVAGE_PIECES, WIN_PIECES } from "../celebrate/pieces.js";
import { KILL_FILMS } from "../celebrate/hd/films.js";
import type { PreviewOmega } from "../celebrate/previewBoards.js";
import { WIN_FILMS } from "../celebrate/hd/winFilms.js";
import { ARMILLARY, AURORA, BEACON, CIRCUIT, FLIP, FLYOVER, KILL_TIMES, MURMUR, RESONANCE, SINGULAR, SURGE, SWEEP, WIN } from "../celebrate/timeline.js";
import { DEMOS } from "../battle/demos.js";
import { STYLES } from "./styles/index.js";

/** What pressing a card plays. */
export type GalleryPlay =
  | { kind: "intro"; style: string; /** The earlier version of its film. */ first?: true }
  | { kind: "missionIntro"; /** The earlier version. */ first?: true }
  | { kind: "gate"; /** The earlier version. */ first?: true }
  | { kind: "outro"; outro: string }
  | { kind: "kill"; piece: string; omega: PreviewOmega }
  | { kind: "win"; win: string }
  | { kind: "effect"; effect: string };

export interface GalleryItem {
  /** Unique; also the name of its preview pictures (art/gallery/<id>-1.webp ...). */
  id: string;
  name: string;
  /** One or two plain sentences. */
  note: string;
  /** About how long it plays at Normal speed, in seconds (an outro: until its Debrief). */
  seconds: number;
  play: GalleryPlay;
  /** A small group heading inside its section ("Alpha", "5th Power Node" ...). */
  group?: string;
  /** A short mark on the card ("Random pool", "Comparison only" ...). */
  tag?: string;
  /** Preview picture moments in seconds after it starts (default: 30%, 55% and 80% of `seconds`; a kill 25%, 45%, 62%). */
  shots?: readonly number[];
}

export interface GallerySection {
  id: string;
  title: string;
  /** When it plays in a game. */
  sub: string;
  items: GalleryItem[];
}

const round1 = (s: number) => Math.round(s * 10) / 10;

// ---------------------------------------------------------------------------------------------
// Intros and openings

const INTRO_NOTES: Record<string, { title: string; note: string; seconds: number }> = {
  intro1: { title: "Ringed planet", note: "The first style: a ringed planet turning in deep space, the ship on ion trails, brackets lock on and the camera dives into the Command Deck.", seconds: 10 },
  intro2: { title: "Capital ship", note: "Low under the capital ship's stern as her drives light, then up and back over the planet at sunrise, an escort passing, lock on, and the ship burns away into the Command Deck.", seconds: 10 },
};

const intros: GalleryItem[] = [
  ...STYLES.map((s) => ({
    id: `intro-${s.id}`,
    name: INTRO_NOTES[s.id]?.title ?? s.name,
    note: INTRO_NOTES[s.id]?.note ?? s.note,
    seconds: round1(s.intro.fullSeconds ?? INTRO_NOTES[s.id]?.seconds ?? 10),
    play: { kind: "intro", style: s.id } as const,
    tag: `Style ${s.name}`,
  })),
  ...STYLES.filter((s) => s.firstIntro).map((s) => ({
    id: `intro-${s.id}-first`,
    name: `${INTRO_NOTES[s.id]?.title ?? s.name}, first version`,
    note: "The film as it was before 24 December 2026, kept unchanged to compare with the new one.",
    seconds: round1(s.firstIntro!.fullSeconds),
    play: { kind: "intro", style: s.id, first: true } as const,
    tag: "Comparison only",
  })),
  {
    id: "mission-intro",
    name: "Mission intro",
    note: "Before every mission: your Flagship drops out of a jump, lays the mission's Field plate by plate beside its name, objective and Threat, jumps away, and the camera lands on the Field. Three arrivals, from either side, never the same twice in a row.",
    seconds: 5,
    play: { kind: "missionIntro" },
    shots: [1.7, 2.7, 3.9],
  },
  {
    id: "logo-gate",
    name: "Logo gate",
    note: "Between screens: two armoured doors slam shut and lock their teeth, the plug with the Aphelion mark drops in, turns and locks, then opens like an eye and the doors part on the next screen.",
    seconds: 2,
    play: { kind: "gate" },
    shots: [0.3, 0.9, 1.42],
  },
  {
    id: "mission-intro-first",
    name: "Mission intro, first version",
    note: "The mission intro as it was before 25 December 2026, kept unchanged to compare with the new one.",
    seconds: 5,
    play: { kind: "missionIntro", first: true },
    tag: "Comparison only",
    shots: [0.9, 2.2, 3.6],
  },
  {
    id: "logo-gate-first",
    name: "Logo gate, first version",
    note: "The logo gate as it was before 25 December 2026, kept unchanged to compare with the new one.",
    seconds: 2.2,
    play: { kind: "gate", first: true },
    tag: "Comparison only",
    shots: [0.45, 0.9, 1.4],
  },
];

// ---------------------------------------------------------------------------------------------
// Campaign outros

const OUTRO_SECONDS: Record<string, number> = {
  terraformer2: 18.8,
  "terraformer2-first": 13.2,
  surface: 18.0,
  "surface-first": 10.6,
  orbital: 18.8,
  "orbital-first": 10.1,
  homecoming: 19.2,
  "homecoming-first": 9.6,
  starchart: 20.4,
  "starchart-first": 18.0,
  sunforge: 23.5,
  voidseal: 21.4,
  terraformer: 11.5,
  signal: 10.4,
  withdrawal: 10.0,
};

/** Picture moments chosen by eye where the default ones miss the film's best moments. */
const OUTRO_SHOTS: Record<string, readonly number[]> = {
  terraformer2: [3.7, 11.8, 18.4],
  "terraformer2-first": [3.4, 10.6, 12.9],
  surface: [6.3, 11.6, 17.4],
  "surface-first": [2.4, 5.9, 9.8],
  orbital: [5.9, 12.8, 18.4],
  "orbital-first": [3.0, 5.6, 8.1],
  homecoming: [6.6, 11.3, 17.7],
  "homecoming-first": [4.2, 7.4, 8.9],
  voidseal: [3.4, 12.2, 20.0],
  starchart: [2.0, 11.6, 18.4],
  "starchart-first": [4.0, 8.9, 15.9],
  sunforge: [2.9, 9.6, 16.9],
  "sunforge-first": [7.5, 12.4, 17.0],
  "voidseal-first": [6.8, 12.4, 19.0],
  terraformer: [3.0, 6.0, 8.2],
  signal: [2.2, 5.0, 6.6],
  "signal-first": [2.5, 4.6, 6.0],
  withdrawal: [1.6, 5.8, 6.5],
  "withdrawal-first": [1.38, 3.35, 6.45],
};

const victory: GalleryItem[] = [...OUTROS, ...FIRST_OUTROS.filter((o) => o.kind !== "loss")].map((o) => ({
  id: `outro-${o.id}`,
  name: o.name,
  note: o.note,
  seconds: (OUTRO_SECONDS[o.id] ?? OUTRO_SECONDS[o.id.replace(/-first$/, "")]) ?? 12,
  play: { kind: "outro", outro: o.id } as const,
  tag: (VICTORY_POOL as readonly string[]).includes(o.id) ? "Random pool" : "Comparison only",
  ...(OUTRO_SHOTS[o.id] ? { shots: OUTRO_SHOTS[o.id] } : {}),
}));

const loss: GalleryItem[] = [...LOSS_OUTROS, ...FIRST_OUTROS.filter((o) => o.kind === "loss")].map((o) => ({
  id: `outro-${o.id}`,
  name: o.name,
  note: o.note,
  seconds: (OUTRO_SECONDS[o.id] ?? OUTRO_SECONDS[o.id.replace(/-first$/, "")]) ?? 11,
  play: { kind: "outro", outro: o.id } as const,
  ...(o.id.endsWith("-first") ? { tag: "Comparison only" } : {}),
  ...(OUTRO_SHOTS[o.id] ? { shots: OUTRO_SHOTS[o.id] } : {}),
}));

// ---------------------------------------------------------------------------------------------
// Mission celebrations

const WIN_SECONDS: Record<string, number> = {
  missionComplete: WIN.total,
  perimeterSweep: SWEEP.total,
  sectorFlip: FLIP.total,
  chainSurge: SURGE.total,
  beaconSpiral: BEACON.total,
  resonance: RESONANCE.total,
  murmuration: MURMUR.total,
  singularity: SINGULAR.total,
  armillary: ARMILLARY.total,
  aurora: AURORA.total,
  circuitTrace: CIRCUIT.total,
  flyover: FLYOVER.total,
};

const WIN_NOTES: Record<string, string> = {
  missionComplete: "A wall of energy stands up at the Field's edge and rolls over the whole of it; every sector heaves under it and answers in gold.",
  perimeterSweep: "Twelve pylons rise out of the dark, a ring of light runs out to them, walls spring up between them and a dome of cells closes over the Field.",
  sectorFlip: "Every sector is thrown up out of its place, turns right over in slow motion over the camera, and slams home, one ring after another.",
  chainSurge: "Lightning out of the sky strikes the last sector; masts rise wherever it leaps, and the whole Field fires its charge back into the sky.",
  beaconSpiral: "Beams from orbit nail the sectors one by one in a spiral, then all of them swing together into one pillar of golden light.",
  resonance: "Two drops of liquid metal fall into the Field; the sectors ride the waves like a sea until all of them find one note and lock.",
  murmuration: "Four hundred small craft wind through the Field as one living flock, then draw themselves up into a great emblem over it.",
  singularity: "The Field becomes a whirlpool and every sector goes down the drain; one breath of dark, then it is all thrown back up and lays itself out again.",
  armillary: "Three great machined rings swing round the Field and a newborn sun, then fall into one plane and lock as its halo.",
  aurora: "Night falls; curtains of light come down between the sectors, draw together into a crown and burst into gold.",
  circuitTrace: "A pulse runs through the gutters; each sector it closes switches on and grows its machines, until together they start the core.",
  flyover: "The capital ship passes low over your head and across the whole Field, then stands on its drives and climbs away with a crack that shakes the board.",
};

/** Picture moments chosen by eye. */
const WIN_SHOTS: Record<string, readonly number[]> = {
  missionComplete: [1.7, 2.9, 5.6],
  perimeterSweep: [2.4, 3.6, 5.8],
  sectorFlip: [1.5, 2.2, 5.9],
  chainSurge: [1.6, 4.0, 4.5],
  beaconSpiral: [1.8, 3.3, 4.6],
  resonance: [1.1, 2.0, 4.1],
  murmuration: [1.3, 2.0, 5.9],
  singularity: [1.6, 3.5, 4.4],
  armillary: [1.4, 2.8, 4.7],
  aurora: [1.6, 3.2, 4.9],
  circuitTrace: [2.1, 4.0, 4.6],
  flyover: [2.0, 2.65, 4.0],
};

const wins: GalleryItem[] = [
  ...WIN_PIECES.map((p) => ({
    id: `win-${p.id}`,
    name: p.name,
    note: WIN_NOTES[p.id] ?? "",
    seconds: round1(WIN_FILMS[p.id]?.total ?? WIN_SECONDS[p.id] ?? 5.5),
    play: { kind: "win", win: p.id } as const,
    group: "Now playing",
    tag: "Random pool",
    ...(WIN_SHOTS[p.id] ? { shots: WIN_SHOTS[p.id] } : {}),
  })),
  // As they were before 25 December 2026; they also play where the 3D ones cannot be drawn.
  ...WIN_PIECES.filter((p) => WIN_FILMS[p.id]).map((p) => ({
    id: `win-${p.id}${FIRST}`,
    name: `${p.name}, first version`,
    note: "The animation as it was before 25 December 2026, kept unchanged to compare with the new one.",
    seconds: round1(WIN_SECONDS[p.id] ?? 5.5),
    play: { kind: "win", win: `${p.id}${FIRST}` } as const,
    group: "First versions",
    tag: "Comparison only",
  })),
];

const KILL_NOTES: Record<string, string> = {
  alphaDown: "Brackets close on the ground round the Alpha, its own light cracks it open and draws in, and it bursts in slow motion, its pieces landing on the board.",
  alphaPurge: "Six pylons rise round it, their walls of energy close and press, and a pillar of light takes the Alpha apart upwards.",
  alphaRail: "Seven coils hang in line out in the dark; the camera goes with the slug as it crosses them and punches clean through the Alpha.",
  alphaErase: "A sheet of light sinks through the Alpha; what it has passed is only points of light, and a whirl of wind carries them away.",
  alphaBurnout: "Nothing touches it: three surges from within turn it white hot, and it blows upwards like a volcano, raining molten pieces on the tiles.",
  alphaTether: "Three harpoons out of the dark bite into its claws, the cables go taut and thrum, and it is torn into three and dragged away.",
  betaBreach: "Three surges throw its shields open and strike the sectors round it; it falls into itself, everything goes dark for a breath, and it explodes across the whole Field.",
  betaBarrage: "The Beta closes a dome of energy cells; eight shells walk in and break it, and a lance of light from orbit burns it into the ground.",
  betaCryo: "Six emitters freeze the Beta mid-struggle and the board with it; it cracks twice and shatters into ice in slow motion, under falling snow.",
  gammaHorizon: "A black hole opens over the Gamma and swallows it, then the sectors round it; it shuts, and in a pillar of light the sectors slam back one by one.",
  gammaArray: "The whole Field becomes a weapon: a lance rises from every sector, their beams break the Gamma's shield, hold it in the air, and four blades cut it into slices.",
  gammaShatter: "Space itself cracks round the Gamma; its splinters hang in slow motion over a rift, fall into a point, and one wave of light turns every sector over and clean.",
  salvageNodes: "Three coil masts rise round the Power Node, streams of energy pour in from the four already taken, and it ignites into a column of light that crosses the Field.",
  salvageFusion: "Three machined rings spin up round the node until it ignites into a small sun; four stars fly in, the fifth leaves the sun, and they close a crown over the Field.",
  salvageCascade: "Five glass reactor cells rise from the ground and fill one after another with the three energies, then fire all they hold into the sky together.",
  salvageCleared: "Six armoured clamps close over the sector like a vault, light leaps to the other two Cleared sectors, and all three lock down in gold.",
  salvageClaim: "A claim tower falls out of the sky and strikes the sector; its streams raise a tower on the other two Cleared sectors, and the three light up in gold.",
  salvageRelay: "The node folds into a crystal, a lance from orbit charges it, and its beam leaps between four mirror craft until it has drawn a five-pointed star.",
  salvagePyramid: "A pylon rises on each Cleared sector, beams join their tips and climb to one point, and a pyramid of hard light closes over the three and fires into the sky.",
  salvageSurvey: "A survey craft hangs over the Field and sweeps it with a curtain of light; hills of light rise from the three Cleared sectors, and posts lock round each.",
};

const omegaOf = (p: { for: readonly string[] }): PreviewOmega => (p.for.includes("Beta") ? "Beta" : p.for.includes("Gamma") ? "Gamma" : p.for.includes("Alpha") ? "Alpha" : "Salvage");

/** Picture moments of the high-detail kills, chosen by eye. */
const KILL_SHOTS: Record<string, readonly number[]> = {
  alphaDown: [1.2, 2.1, 2.7],
  alphaPurge: [1.3, 2.2, 2.7],
  alphaRail: [1.2, 1.7, 2.4],
  alphaErase: [1.2, 1.75, 2.8],
  alphaBurnout: [1.5, 2.2, 2.8],
  alphaTether: [1.3, 1.8, 2.7],
  betaBreach: [2.3, 3.7, 4.3],
  betaBarrage: [2.4, 3.15, 4.4],
  betaCryo: [1.9, 3.1, 4.1],
  gammaHorizon: [2.2, 4.4, 6.1],
  gammaArray: [2.6, 4.65, 6.2],
  gammaShatter: [2.3, 3.6, 5.5],
};

const kills: GalleryItem[] = [
  ...KILL_PIECES.map((p) => ({
    id: `kill-${p.id}`,
    name: p.name,
    note: KILL_NOTES[p.id] ?? "",
    seconds: round1(KILL_FILMS[p.id]?.times.total ?? KILL_TIMES[p.id]?.total ?? 5),
    play: { kind: "kill", piece: p.id, omega: omegaOf(p) } as const,
    group: `${omegaOf(p)} killed`,
    tag: "Random pool",
    ...(KILL_SHOTS[p.id] ? { shots: KILL_SHOTS[p.id] } : {}),
  })),
  // As they were before 25 December 2026; they also play where the 3D ones cannot be drawn.
  ...KILL_PIECES.filter((p) => KILL_FILMS[p.id]).map((p) => ({
    id: `kill-${p.id}${FIRST}`,
    name: `${p.name}, first version`,
    note: "The animation as it was before 25 December 2026, kept unchanged to compare with the new one.",
    seconds: round1(KILL_TIMES[p.id]?.total ?? 5),
    play: { kind: "kill", piece: `${p.id}${FIRST}`, omega: omegaOf(p) } as const,
    group: "First versions",
    tag: "Comparison only",
  })),
];

const SALVAGE_SHOTS: Record<string, readonly number[]> = {
  salvageNodes: [1.8, 2.6, 3.2],
  salvageFusion: [1.8, 2.6, 4.6],
  salvageCascade: [1.8, 3.2, 3.9],
  salvageRelay: [1.8, 3.2, 3.9],
  salvageCleared: [1.6, 2.4, 3.7],
  salvageClaim: [1.6, 2.4, 3.7],
  salvageSurvey: [0.9, 1.6, 3.7],
  salvagePyramid: [1.6, 3.1, 3.7],
};

const salvagePieces = [...SALVAGE_PIECES].sort((a, b) => (a.for[0] === b.for[0] ? 0 : a.for[0] === "Power Nodes" ? -1 : 1));

const salvage: GalleryItem[] = [
  ...salvagePieces.map((p) => ({
    id: `salvage-${p.id}`,
    name: p.name,
    note: KILL_NOTES[p.id] ?? "",
    seconds: round1(KILL_FILMS[p.id]?.times.total ?? KILL_TIMES[p.id]?.total ?? 5),
    play: { kind: "kill", piece: p.id, omega: "Salvage" } as const,
    group: p.for.includes("Power Nodes") ? "5th Power Node taken" : "3rd Cleared sector",
    tag: "Random pool",
    ...(SALVAGE_SHOTS[p.id] ? { shots: SALVAGE_SHOTS[p.id] } : {}),
  })),
  // As they were before 25 December 2026; they also play where the 3D ones cannot be drawn.
  ...salvagePieces.filter((p) => KILL_FILMS[p.id]).map((p) => ({
    id: `salvage-${p.id}${FIRST}`,
    name: `${p.name}, first version`,
    note: "The animation as it was before 25 December 2026, kept unchanged to compare with the new one.",
    seconds: round1(KILL_TIMES[p.id]?.total ?? 5),
    play: { kind: "kill", piece: `${p.id}${FIRST}`, omega: "Salvage" } as const,
    group: "First versions",
    tag: "Comparison only",
  })),
];

/** The gameplay effects (designer 2026-12-25), in the order of battle/demos.ts. */
const effects: GalleryItem[] = DEMOS.map((d) => ({ id: `fx-${d.id}`, name: d.name, note: d.note, seconds: d.seconds, play: { kind: "effect", effect: d.id } as const, group: d.group, shots: d.shots }));

export const GALLERY: GallerySection[] = [
  { id: "intros", title: "Intros", sub: "When the game opens, before every mission, and between screens.", items: intros },
  { id: "victory", title: "Campaign victory outros", sub: "After the last mission is won: one of the random pool, then the Debrief.", items: victory },
  { id: "loss", title: "Campaign loss outros", sub: "After a lost or conceded Campaign: one of these at random, then the Debrief.", items: loss },
  { id: "wins", title: "Mission wins", sub: "After every mission won: one of these at random.", items: wins },
  { id: "kills", title: "Omega kills", sub: "When the last Omega unit an Eliminate mission needs is destroyed: one of its type at random.", items: kills },
  { id: "salvage", title: "Salvage milestones", sub: "Salvage missions: the 5th Power Node taken, or the 3rd sector Cleared with five taken.", items: salvage },
  { id: "effects", title: "Gameplay effects", sub: "What the units, Bays, Orders and Modules do on the Field. Each can be played again and compared with its first version.", items: effects },
];

export const GALLERY_ITEMS: GalleryItem[] = GALLERY.flatMap((s) => s.items);

/** The preview picture moments of an item, in seconds after it starts. */
export function shotsOf(it: GalleryItem): readonly number[] {
  // A kill or a Salvage milestone zooms back out in its last third: its pictures come earlier.
  const at = it.play.kind === "kill" ? [0.25, 0.45, 0.62] : [0.3, 0.55, 0.8];
  return it.shots ?? at.map((f) => round1(it.seconds * f));
}
