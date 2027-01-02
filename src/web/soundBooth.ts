/**
 * What the Soundbooth shows (designer 2026-12-29, briefing/SoundboothPage.tsx): every sound heard while playing,
 * a card each, with its files and every place it is used. The gameplay's effects come from soundList.ts; here
 * are the ones used beside them: the deep bass, the sounds of the kills, wins and Salvage milestones (borrowed
 * from the outros), the music and the ambience. `tests/unit/soundbooth.test.ts` checks the places of the
 * celebrations against the films themselves.
 *
 * `fx`: the effect in the Animations gallery that shows the place (demos.ts, or a piece of pieces.ts). The
 * card plays it with the sound (BoothStage.tsx); one with a name fills the screen (celebrations, the gate).
 */

import { KILL_PIECES, SALVAGE_PIECES, WIN_PIECES } from "./celebrate/pieces.js";
import { filmLevel } from "./filmSound.js";
import { BEDS, LIFTS, ONESHOTS, OVERLOADS, OVERLOAD_ONESHOTS, STINGS, THEME, trackName, WAVES } from "./music.js";
import { SOUNDS } from "./sound.js";
import { GAME_SOUNDS } from "./soundList.js";
import { versionOf } from "./soundChoices.js";

export interface BoothPlace {
  text: string;
  /** Celebrations by name, or nothing. */
  names?: string[];
  /** The gallery's effects or pieces that show it. */
  fx?: string[];
}
export interface BoothCard {
  /** "sfx-rail", or "music-command" for a pool of pieces. */
  id: string;
  title: string;
  places: BoothPlace[];
  files: { file: string; name: string }[];
  /** A pool of pieces with names of their own; each has its own loudness. Else the versions of one effect. */
  pieces?: boolean;
  /** How loud the game plays it, 0..1, before any change. */
  level: number;
}
export type BoothKind = "flagship" | "shots" | "moves" | "units" | "tiles" | "energy" | "overload" | "setup" | "buttons" | "bass" | "celebrations" | "music" | "ambience";
export interface BoothGroup {
  id: BoothKind;
  title: string;
  sub?: string;
  cards: BoothCard[];
}

/** The gallery's effects that show each gameplay sound (ids of battle/demos.ts, without "fx-"). */
export const SOUND_FX: Record<string, string[]> = {
  rail: ["bay-rail"],
  laser: ["bay-laser"],
  missile: ["order-missiles", "bombing"],
  "module-yellow": ["module-yellow"],
  "module-red": ["module-red"],
  "module-blue": ["module-blue"],
  tractor: ["weapon-tractor"],
  scan: ["weapon-scan"],
  "flagship-hit": ["flagship-hit"],
  overhaul: ["overhaul"],
  "shot-sentinel": ["shot-sentinel"],
  "shot-flare": ["shot-flare"],
  "shot-sleeper": ["shot-sleeper"],
  "shot-gyro": ["shot-gyro"],
  "shot-omega": ["shot-omega"],
  "shot-mecha": ["shot-mecha"],
  "fuse-blast": ["fuse-tick", "fuse-mortar", "fuse-feedback"],
  fizzle: ["fizzle"],
  move: ["move", "walk", "swap"],
  teleport: ["teleport"],
  turn: ["turn"],
  "mecha-land": ["move"],
  "mecha-attack": ["mecha-attack"],
  "ally-drop": ["ally-drop"],
  hit: ["hit"],
  "shield-block": ["hit-shield", "hit-barrier"],
  destroyed: ["destroyed-bot", "destroyed-sentinel", "destroyed-flare", "destroyed-sleeper", "destroyed-gyro", "destroyed-mecha"],
  wreck: ["wreck"],
  "shield-up": ["shield", "bioshield"],
  repair: ["repair"],
  boost: ["boost"],
  barrier: ["barrier"],
  "fuse-set": ["fuse-on"],
  "gyro-drain": ["drain-gyro"],
  reveal: ["reveal-bot", "reveal-sentinel", "reveal-sleeper", "reveal-gyro", "reveal-mecha", "reveal-flare"],
  "reveal-omega": ["reveal-omega"],
  uncover: ["uncover", "bury", "bury-unit"],
  alert: ["overload-start"],
  "sleeper-wake": ["wake-sleeper", "alert-sleeper"],
  energy: ["energy-flight"],
  "heat-gain": ["heat-gained"],
  "heat-pay": ["heat-paid"],
  "heat-ray": ["heat-wave"],
  meltdown: ["meltdown"],
  "overload-start": ["overload-start"],
  "overload-end": ["overload-end"],
  "end-button": ["end-sun", "end-reactor", "end-singularity", "end-orb", "end-hazard", "end-forge", "end-gate"],
  exposure: ["end-sun", "end-reactor", "end-singularity", "end-orb", "end-hazard", "end-forge", "end-gate"],
};
/** Sounds the game plays quieter than their file (FieldView.tsx). */
const QUIETER: Record<string, number> = { turn: 0.7, uncover: 0.7, "deep-drop": 0.55, "deep-boom": 0.7 };

/** The effects each celebration plays (its film's `sounds`; the test fails when they differ). */
export const CELEBRATION_SOUNDS: Record<string, string[]> = {
  alphaDown: ["sat-snap", "hull-breach", "deep-drop"],
  alphaPurge: ["sat-snap", "sky-beam", "deep-drop"],
  alphaRail: ["sat-snap", "forge-thrum", "seal-lance-fire", "hull-breach", "deep-drop"],
  alphaErase: ["sat-snap", "grid-sweep", "starlight-return", "deep-drop"],
  alphaBurnout: ["spire-ignition", "forge-thrum", "forge-ignite", "deep-drop"],
  alphaTether: ["hull-impact", "seal-thrum", "hull-breach", "deep-drop"],
  betaBreach: ["sat-snap", "seal-thrum", "implosion", "void-release", "terraform-shockwave", "deep-boom"],
  betaBarrage: ["sat-snap", "hull-impact", "terraform-shockwave", "shield-block", "deep-drop", "siege-lance", "deep-boom"],
  betaCryo: ["sat-snap", "atmosphere-clear", "forge-keystone", "terraform-shockwave", "starlight-return", "deep-boom"],
  gammaHorizon: ["sat-snap", "void-drone", "implosion", "void-release", "deep-boom", "mecha-land"],
  gammaArray: ["claim-build", "sky-beam", "terraform-shockwave", "shield-block", "deep-drop", "seal-lance-fire", "void-release", "deep-boom"],
  gammaShatter: ["hostile-surge", "hull-breach", "deep-drop", "void-drone", "implosion", "void-release", "deep-boom", "starlight-return"],
  salvageNodes: ["claim-build", "home-stream", "deep-swell", "sky-beam", "deep-boom", "grid-sweep"],
  salvageFusion: ["escort-spiral", "deep-swell", "forge-ignite", "deep-boom", "home-shell", "deep-drop"],
  salvageCascade: ["claim-build", "forge-thrum", "orbital-lock", "deep-swell", "siege-lance", "deep-boom"],
  salvageRelay: ["chart-charge", "constellation-link", "sky-beam", "deep-drop", "deep-swell", "home-shell", "deep-boom"],
  salvageCleared: ["claim-build", "orbital-lock", "deep-drop", "constellation-link", "deep-swell", "deep-boom"],
  salvageClaim: ["ship-descend", "mecha-land", "deep-boom", "claim-build", "home-stream", "claim-beacon", "deep-drop"],
  salvageSurvey: ["escort-spiral", "star-ignite", "deep-drop", "grid-sweep", "deep-swell", "orbital-lock", "deep-boom"],
  salvagePyramid: ["claim-build", "constellation-link", "home-stream", "deep-swell", "home-shell", "deep-boom"],
  missionComplete: ["spire-ignition", "grid-sweep", "deep-swell", "forge-ignite", "deep-boom"],
  perimeterSweep: ["claim-build", "grid-sweep", "deep-drop", "home-shell", "orbital-lock", "deep-boom"],
  sectorFlip: ["deep-drop", "escort-spiral", "mecha-land", "forge-lattice", "deep-boom"],
  chainSurge: ["siege-lance", "deep-drop", "constellation-link", "forge-thrum", "deep-swell", "sky-beam", "deep-boom"],
  beaconSpiral: ["sky-beam", "deep-drop", "deep-swell", "forge-ignite", "deep-boom"],
  resonance: ["river-sea", "deep-drop", "home-stream", "forge-thrum", "home-shell", "deep-boom"],
  murmuration: ["escort-spiral", "deep-swell", "jump-charge", "orbital-lock", "deep-boom"],
  singularity: ["jump-charge", "deep-swell", "deep-drop", "deep-boom", "forge-ignite", "forge-lattice"],
  armillary: ["claim-build", "forge-ignite", "deep-drop", "escort-spiral", "orbital-lock", "deep-boom"],
  aurora: ["home-wave", "deep-swell", "world-wave", "jump-charge", "world-dawn", "deep-boom"],
  circuitTrace: ["chart-charge", "deep-drop", "claim-build", "deep-swell", "sky-beam", "deep-boom"],
  flyover: ["ship-descend", "deep-swell", "deep-drop", "jump-charge", "jump-away", "deep-boom"],
};
/** The names of the celebrations' sounds on their cards. */
const BORROWED: Record<string, string> = {
  "sat-snap": "Target lock",
  "hull-impact": "Heavy blow",
  "hull-breach": "Great burst",
  "terraform-shockwave": "Shock wave",
  "implosion": "Implosion",
  "void-release": "Release",
  "void-drone": "Void drone",
  "sky-beam": "Pillar of light",
  "siege-lance": "Lance from orbit",
  "seal-lance-fire": "Lance shot",
  "seal-thrum": "Strain",
  "forge-thrum": "Deep pulse",
  "forge-ignite": "Ignition",
  "forge-keystone": "Deep crack",
  "forge-lattice": "Lattice of light",
  "spire-ignition": "Heat building",
  "atmosphere-clear": "Rising frost",
  "starlight-return": "Shimmer",
  "hostile-surge": "Core critical",
  "grid-sweep": "Sweep",
  "claim-build": "Powering up",
  "claim-beacon": "Beacon",
  "orbital-lock": "Clamp lock",
  "home-stream": "Stream of energy",
  "home-shell": "Shell closes",
  "home-wave": "Wave of light",
  "world-wave": "Great wave",
  "world-dawn": "Dawn",
  "river-sea": "Splash of light",
  "escort-spiral": "Fly-round",
  "ship-descend": "Ship comes down",
  "constellation-link": "Link",
  "chart-charge": "Charge",
  "jump-away": "Jump away",
  "jump-charge": "Drive charging",
  "star-ignite": "Ping",
};

const effectFiles = (name: string) => (SOUNDS[`sfx-${name}`] ?? []).slice().sort((a, b) => versionOf(a) - versionOf(b)).map((file) => ({ file, name: `Version ${versionOf(file)}` }));
const pieces = (files: string[]) => files.map((file) => ({ file, name: file.startsWith("ambient-") ? ambientName(file) : trackName(file) }));
export function ambientName(file: string): string {
  return file.replace(/^ambient-(oneshot-)?/, "").replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
}

/** Where the celebrations use a sound: one place for the kills, one for the wins, one for the milestones. */
function celebrationPlaces(name: string): BoothPlace[] {
  const uses = (list: { id: string; name: string }[], text: string): BoothPlace[] => {
    const hit = list.filter((p) => CELEBRATION_SOUNDS[p.id]?.includes(name));
    return hit.length ? [{ text, names: hit.map((p) => p.name), fx: hit.map((p) => p.id) }] : [];
  };
  return [...uses(KILL_PIECES, "Omega kills"), ...uses(WIN_PIECES, "Mission wins"), ...uses(SALVAGE_PIECES, "Salvage milestones")];
}

const all = (list: { id: string; name: string }[]) => ({ names: list.map((p) => p.name), fx: list.map((p) => p.id) });
const effect = (name: string, title: string, places: BoothPlace[], level = QUIETER[name] ?? 1): BoothCard => ({ id: `sfx-${name}`, title, places: [...places, ...celebrationPlaces(name)], files: effectFiles(name), level });

export const BOOTH: BoothGroup[] = [
  ...GAME_SOUNDS.map((g) => ({
    id: g.pack as BoothKind,
    title: g.title,
    cards: g.sounds.map((s) => effect(s.name, s.title, [{ text: s.where, ...(SOUND_FX[s.name] ? { fx: SOUND_FX[s.name]!.map((x) => `fx-${x}`) } : s.name === "gate" ? { names: ["The gate"], fx: ["logo-gate"] } : {}) }])),
  })),
  {
    id: "bass",
    title: "Deep bass",
    sub: "Played under other sounds at the great moments.",
    cards: [
      effect("deep-drop", "Bass drop", [
        { text: "The first hits of Exposure at Overload End", fx: SOUND_FX.exposure!.map((x) => `fx-${x}`) },
        { text: "An Omega unit's Alert", fx: ["fx-alert-omega"] },
        { text: "The Ally's Mecha lands in an Allied Drop", fx: ["fx-ally-drop"] },
      ]),
      effect("deep-boom", "Bass boom", [{ text: "An Overload begins, and ends", fx: ["fx-overload-start", "fx-overload-end"] }]),
      effect("deep-swell", "Bass swell", [], filmLevel("deep-swell")),
    ],
  },
  {
    id: "celebrations",
    title: "Kills, wins and milestones",
    sub: "Most come from the outros. A change here is heard in the celebrations only; the intros and outros stay as they are.",
    cards: [
      effect("mission-complete", "Mission Complete", [{ text: "The Mission Complete banner of every mission win", ...all(WIN_PIECES) }]),
      effect("count-lock", "The count goes up", [{ text: "Every Omega kill, as its count goes up", ...all(KILL_PIECES) }, { text: "Every Salvage milestone, as its count goes up", ...all(SALVAGE_PIECES) }], filmLevel("count-lock")),
      ...Object.entries(BORROWED).map(([name, title]) => effect(name, title, [], filmLevel(name))),
    ],
  },
  {
    id: "music",
    title: "Music",
    sub: "Switch a piece off and it leaves the rotation.",
    cards: [
      { id: "music-command", title: "In play", places: [{ text: "During the Command phase, one piece after another, shuffled" }], files: pieces(WAVES()), pieces: true, level: 1 },
      { id: "music-overload", title: "Overload", places: [{ text: "During an Overload" }, { text: "For about a minute and a half after a Beta or a Gamma is revealed" }], files: pieces(OVERLOADS()), pieces: true, level: 1 },
      { id: "music-omega", title: "Omega destroyed", places: [{ text: "An Omega unit is destroyed: one of these at random (Momentum in the Command phase only)" }], files: pieces([...STINGS(), ...LIFTS()]), pieces: true, level: 1 },
      { id: "music-deck", title: "Command Deck", places: [{ text: "The Command Deck, the briefing and the Mission Preparation screens" }], files: pieces([THEME]), pieces: true, level: 1 },
    ],
  },
  {
    id: "ambience",
    title: "Ambience",
    cards: [
      { id: "ambient-beds", title: "Background", places: [{ text: "Under the whole mission: one of these at random each time play starts" }], files: pieces(BEDS()), pieces: true, level: 1 },
      {
        id: "ambient-shots",
        title: "Sounds of the ship",
        places: [{ text: "Now and then while you play" }, { text: `In an Overload only these: ${OVERLOAD_ONESHOTS.map(ambientName).join(", ")}` }],
        files: pieces(ONESHOTS()),
        pieces: true,
        level: 0.9,
      },
    ],
  },
];
export const BOOTH_CARDS: BoothCard[] = BOOTH.flatMap((g) => g.cards);
