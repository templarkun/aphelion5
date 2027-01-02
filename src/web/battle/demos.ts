/**
 * Every gameplay effect on a made-up board, for the Animations gallery (gallery.ts lists them, EffectPreview.tsx
 * plays them) and for the tests: a board before, and the same board after an answer with its events. No
 * game is played; the numbers are only for the picture.
 */

import type { GameData } from "../../data/index.js";
import type { GameEventBody } from "../../engine/events.js";
import { type GameState, type SectorKey, type TileId, noTokens } from "../../engine/state.js";
import type { EndButton, Exposure } from "../features.js";
import { previewField, withEvents } from "../celebrate/previewBoards.js";

export type DemoGroup = "Unit triggers" | "Unit interaction" | "Attacks" | "The Overload" | "Flagship, Heat and energy";

export interface Panel {
  what: "bay" | "order" | "module" | "heat" | "flagship" | "end";
  label: string;
  /** Its number, or the Order's rule. */
  id?: number | string;
  colour?: "Yellow" | "Red" | "Blue";
}

export interface Demo {
  id: string;
  group: DemoGroup;
  name: string;
  note: string;
  /** About how long it is seen, with what lingers. */
  seconds: number;
  /** The gallery's three pictures, seconds after it starts. */
  shots: readonly [number, number, number];
  /** The thing it is fired from, beside the Field: a button, a card, the Heat counter, your Flagship. */
  panel?: Panel;
  /** Exposure's look, where the demo shows one (else the Feature chosen). */
  exposure?: Exposure;
  /** The End the Overload button itself, in this look: it is pressed, and the Overload ends as it lets go. */
  button?: EndButton;
  /** The board before it, where that is not the Dark tile. */
  set?: (b: DemoBoard) => void;
  /** Changes the board and says what happened. */
  play: (b: DemoBoard) => GameEventBody[];
}

/** The middle of the action: the sector most demos use. */
export const HERE: SectorKey = "0,1";
type Body<K extends GameEventBody["kind"]> = Extract<GameEventBody, { kind: K }>;

export class DemoBoard {
  constructor(
    readonly s: GameState,
    readonly data: GameData,
    private takeTile: (unitId: string) => TileId | undefined,
  ) {}
  type(unitId: string): string {
    return this.data.units.byId.get(unitId)?.type ?? "Bot";
  }
  top(k: SectorKey): TileId {
    return this.s.field[k]!.at(-1)!;
  }
  /** A unit, face up, on top of a sector (before the answer: call it in `set`). */
  put(k: SectorKey, unitId: string, tokens: Partial<GameState["tiles"][string]["tokens"]> = {}, faceUp = true): TileId {
    let t = this.takeTile(unitId);
    if (t === undefined) {
      // No copy left: any tile stands in for it.
      t = `demo-${unitId}-${Object.keys(this.s.tiles).length}`;
      this.s.tiles[t] = { ...structuredClone(Object.values(this.s.tiles)[0]!), unitId };
    }
    this.s.tiles[t] = { ...this.s.tiles[t]!, faceUp, facing: 0, tokens: { ...noTokens(), ...tokens } };
    this.s.field[k]!.push(t);
    return t;
  }
  lift(k: SectorKey): TileId {
    return this.s.field[k]!.pop()!;
  }
  tok(k: SectorKey): GameState["tiles"][string]["tokens"] {
    return this.s.tiles[this.top(k)]!.tokens;
  }
  who(k: SectorKey): { tile: TileId; unitId: string; type: string; sector: SectorKey } {
    const t = this.top(k);
    const unitId = this.s.tiles[t]!.unitId ?? "?";
    return { tile: t, unitId, type: this.type(unitId), sector: k };
  }
  hit(k: SectorKey, amount: number, rule: string, more: Partial<Body<"hit">> = {}): Body<"hit"> {
    const w = this.who(k);
    const e: Body<"hit"> = { kind: "hit", ...w, amount, damage: amount, shields: 0, rule, ...more };
    const t = this.tok(k);
    t.damage += e.damage;
    t.shield = Math.max(0, t.shield - e.shields);
    return e;
  }
  kill(k: SectorKey): Body<"destroyed"> {
    const w = this.who(k);
    this.lift(k);
    return { kind: "destroyed", ...w, wreck: false };
  }
}

const UNITS: Record<string, string> = { Bot: "B_02", Sentinel: "S_12", Flare: "F_13", Sleeper: "P_05", Gyro: "G_20", Omega: "O_01", Mecha: "M_07" };

const reveal = (type: string, note: string, seconds: number, shots: [number, number, number]): Demo => ({
  id: `reveal-${type.toLowerCase()}`,
  group: "Unit triggers",
  name: `${type} revealed`,
  note,
  seconds,
  shots,
  play: (b) => {
    const t = b.put(HERE, UNITS[type]!, {}, false);
    // The start board (cloned before) does not have it: `demo` puts it there face down as well.
    b.s.tiles[t]!.faceUp = true;
    return [{ kind: "revealed", tile: t, unitId: UNITS[type]!, type, sector: HERE }];
  },
});

const act = (type: string, id: string, name: string, how: "alert" | "wake" | "drain", note: string, seconds: number, shots: [number, number, number], wreck = false): Demo => ({
  id,
  group: "Unit triggers",
  name,
  note,
  seconds,
  shots,
  play: (b) => {
    const w = b.who(HERE);
    b.tok(HERE).alert = how === "wake";
    if (how === "drain" || wreck) b.lift(HERE);
    return [{ kind: "activated", ...w, how, ...(wreck ? { wreck: true as const } : {}) }];
  },
});

export const DEMOS: Demo[] = [
  reveal("Bot", "The Dark tile is thrown up, turns over and drops home; its lamps come on and a line of light reads it.", 1.2, [0.2, 0.62, 0.8]),
  reveal("Sentinel", "Rings of light lock round it and a dome of energy cells closes over the tile and rings once.", 1.9, [0.2, 0.8, 1.15]),
  reveal("Sleeper", "Cold breath rolls off it over the board, and two slow heartbeats of blue light.", 2, [0.2, 0.75, 1.1]),
  reveal("Gyro", "Its rings spin up round it and throw off green sparks.", 1.8, [0.2, 0.7, 0.95]),
  reveal("Mecha", "Its frame lights up, a line of light reads it and sparks run off it.", 1.5, [0.2, 0.62, 0.85]),
  reveal("Flare", "The Dark tile strains and cracks with light, turns over, and the sun breaks out of it in loops of fire.", 2.5, [0.42, 1.02, 1.25]),
  reveal("Omega", "Light is dragged in from all round; it slams down, space folds and lightning lashes the sectors near it.", 2.5, [0.44, 1.05, 1.3]),
  act("Sentinel", "alert-sentinel", "Sentinel Alert", "alert", "Its sights close on their mark, its light flares and strikes out.", 1.4, [0.2, 0.38, 0.55]),
  act("Flare", "alert-flare", "Flare Alert", "alert", "Heat wells up in it and breaks out in tongues of fire.", 1.5, [0.25, 0.4, 0.6]),
  act("Sleeper", "alert-sleeper", "Sleeper Alert", "alert", "A column of cold light stands up out of it and its breath runs over the ground.", 1.5, [0.2, 0.4, 0.7]),
  act("Omega", "alert-omega", "Omega Alert", "alert", "Space turns round it, lightning crawls over the ground, and it lets go.", 1.6, [0.3, 0.48, 0.65]),
  act("Sleeper", "wake-sleeper", "Sleeper wakes", "wake", "No Dark sector is left: two heartbeats, and an eye of light opens across it.", 1.5, [0.12, 0.42, 0.6]),
  act("Gyro", "drain-gyro", "Gyro drained", "drain", "It rises and spins, light pours into it, and it goes up in a shaft of its own energy.", 1.7, [0.35, 0.62, 0.85]),
  act("Omega", "alert-wreck", "Wreck Alert", "alert", "What is left of it catches fire twice, coughs smoke and is gone.", 1.4, [0.08, 0.26, 0.6], true),
  ...(["tick", "mortar", "feedback"] as const).map(
    (fuse): Demo => ({
      id: `fuse-${fuse}`,
      group: "Unit triggers",
      name: `${fuse[0]!.toUpperCase()}${fuse.slice(1)} token goes off`,
      note: { tick: "A spark runs in along a spiral, faster and faster, and the unit takes the blast.", mortar: "The spark runs in, and the token fires its shell from the unit.", feedback: "The red spark runs in, and its lightning is on its way to your Flagship." }[fuse],
      seconds: 1.5,
      shots: [0.2, 0.4, 0.55],
      play: (b) => {
        const w = b.who(HERE);
        b.tok(HERE)[fuse] = 0;
        return [{ kind: "fuse", tile: w.tile, unitId: w.unitId, sector: HERE, fuse }];
      },
    }),
  ),
  {
    id: "fizzle",
    group: "Unit triggers",
    name: "No effect",
    note: "The unit's effect finds nothing to change: it catches, sputters and goes out in a puff of smoke.",
    seconds: 1.5,
    shots: [0.06, 0.26, 0.5],
    play: (b) => [{ kind: "fizzled", ...b.who(HERE) }],
  },
];

/** A demo of the second group: what stands there first, then what happens. */
const demo = (group: DemoGroup, id: string, name: string, note: string, seconds: number, shots: [number, number, number], set: (b: DemoBoard) => void, play: Demo["play"]): Demo => ({ id, group, name, note, seconds, shots, set, play });
const on = (unitId: string, tokens?: Partial<GameState["tiles"][string]["tokens"]>) => (b: DemoBoard) => void b.put(HERE, unitId, tokens);
/** A unit goes from sector to sector. */
const travel = (b: DemoBoard, path: SectorKey[], how: "move" | "teleport" = "move"): GameEventBody[] => {
  const w = b.who(path[0]!);
  b.s.field[path.at(-1)!]!.push(b.lift(path[0]!));
  return path.slice(1).map((to, i) => ({ kind: "moved", tile: w.tile, unitId: w.unitId, from: path[i]!, to, how }));
};
type Change = Body<"tokens">["change"];
const token = (id: string, name: string, note: string, unitId: string, start: Partial<GameState["tiles"][string]["tokens"]>, change: Change, n: number, end: Partial<GameState["tiles"][string]["tokens"]>, shots: [number, number, number], boost = false): Demo =>
  demo("Unit interaction", id, name, note, 1.3, shots, on(unitId, start), (b) => {
    const w = b.who(HERE);
    Object.assign(b.tok(HERE), end);
    return [{ kind: "tokens", tile: w.tile, unitId: w.unitId, sector: HERE, change, n, ...(boost ? { boost: true } : {}) }];
  });
/** The top unit changes places with the tile beneath it (Bury). */
const bury = (b: DemoBoard): GameEventBody[] => {
  const w = b.who(HERE);
  const st = b.s.field[HERE]!;
  const t = b.tok(HERE);
  const had = { tokens: t.shield > 0, alert: t.alert };
  b.s.tiles[w.tile]!.tokens = noTokens();
  const up = st.at(-2)!;
  st.splice(-2, 2, w.tile, up);
  const u = b.s.tiles[up]!;
  const unitId = u.unitId ?? "B_02";
  return [{ kind: "buried", ...w, beneath: { tile: up, ...(u.faceUp ? { unitId, type: b.type(unitId) } : {}) }, ...had, deeper: st.length - 2 }];
};
const destroyed = (type: string, note: string): Demo =>
  demo("Unit interaction", `destroyed-${type.toLowerCase()}`, `${type} destroyed`, note, 2, [0.2, 0.42, 0.75], on(UNITS[type]!), (b) => [b.kill(HERE)]);

DEMOS.push(
  demo("Unit interaction", "move", "A Mecha moves", "It lifts off on its jets, leans into its way and comes down, a little fine dust pressed out all round it.", 1.2, [0.12, 0.24, 0.45], (b) => void b.put("0,2", "M_07"), (b) => travel(b, ["0,2", HERE])),
  demo("Unit interaction", "walk", "A walk", "Several moves in a row are one flight along the path, over every sector it passes.", 1.6, [0.2, 0.42, 0.75], (b) => void b.put("-1,1", "M_01"), (b) => travel(b, ["-1,1", HERE, "0,2"])),
  demo("Unit interaction", "teleport", "A teleport", "It is taken apart into light, crosses as a swarm and is put together again.", 1.4, [0.18, 0.34, 0.56], () => {}, (b) => travel(b, ["1,-1", HERE], "teleport")),
  demo("Unit interaction", "swap", "Two units swap", "One passes high, the other low, each trailing its own light round a ring.", 1.3, [0.16, 0.27, 0.38], on("M_06"), (b) => {
    const to: SectorKey = "1,1";
    const [x, y] = [b.lift(HERE), b.lift(to)];
    b.s.field[HERE]!.push(y);
    b.s.field[to]!.push(x);
    return [{ kind: "swapped", a: x, b: y, from: HERE, to }];
  }),
  demo("Unit interaction", "turn", "A unit turns", "Rings of bearings swing its arrows round and lock.", 1.2, [0.1, 0.22, 0.38], on("M_02"), (b) => {
    const w = b.who(HERE);
    b.s.tiles[w.tile]!.facing = 2;
    return [{ kind: "turned", tile: w.tile, unitId: w.unitId, sector: HERE, by: 2 }];
  }),
  token("boost", "A Boost", "Gold light is driven up through the unit, ring after ring.", "S_12", {}, "repair", 1, {}, [0.14, 0.28, 0.44], true),
  token("shield", "A Shield token", "Cells of energy close over the unit and sink into its plating.", "S_12", {}, "shield", 1, { shield: 1 }, [0.16, 0.32, 0.5]),
  token("bioshield", "A Bio-shield token", "Living green cells wind themselves round it.", "P_05", {}, "bioShield", 1, { bioShield: 1 }, [0.16, 0.32, 0.5]),
  token("repair", "Damage removed", "A line of light runs up the unit and welds it shut.", "M_07", { damage: 2 }, "repair", 1, { damage: 1 }, [0.12, 0.26, 0.42]),
  token("barrier", "A Barrier", "The field drops over the unit, meets the ground and rings once.", "S_12", {}, "barrier", 1, { barrier: true }, [0.14, 0.3, 0.5]),
  token("barrier-gone", "A Barrier removed", "It lets go from the ground up and drifts away as light.", "S_12", { barrier: true }, "barrierGone", 1, { barrier: false }, [0.1, 0.24, 0.42]),
  token("fuse-on", "A Fuse token placed", "It drops on with a trail of light, bounces once and arms itself.", "S_12", {}, "mortar", 1, { mortar: 1 }, [0.1, 0.22, 0.38]),
  token("fuse-off", "A Fuse token removed", "Its light gutters and goes out in a curl of smoke.", "S_12", { tick: 1 }, "fuseGone", 1, { tick: 0 }, [0.05, 0.16, 0.34]),
  token("alert-off", "An Alert cancelled", "The warning light flickers and dies.", "S_12", { alert: true }, "alertGone", 1, { alert: false }, [0.05, 0.16, 0.34]),
  demo("Unit interaction", "uncover", "A unit uncovered", "The tile above is thrown off and burns away.", 1.2, [0.08, 0.2, 0.36], (b) => (b.put(HERE, "G_20"), void b.put(HERE, "B_02")), (b) => {
    b.lift(HERE);
    return [{ kind: "uncovered", ...b.who(HERE) }];
  }),
  demo("Unit interaction", "bury", "A unit is buried", "Its tokens fly off, it is drawn out to the side, the tile beneath it rises, and it slides in under that one.", 2.8, [0.55, 1.05, 1.32], on("S_12", { shield: 2, alert: true }), (b) => bury(b)),
  demo("Unit interaction", "bury-unit", "Buried under a unit", "The tile beneath lies face up: that unit comes up and takes its place.", 2.8, [0.55, 1.05, 1.32], (b) => (b.put(HERE, "G_20"), void b.put(HERE, "M_07")), (b) => bury(b)),
  demo("Unit interaction", "hit", "A hit", "It is knocked back, its plating splits and glows, metal flies.", 1.4, [0.04, 0.12, 0.3], on("S_12"), (b) => [b.hit(HERE, 2, "demo")]),
  demo("Unit interaction", "hit-shield", "A hit on Shields", "The Shield tokens take it: their cells flare where it struck and break into light.", 1.3, [0.05, 0.16, 0.3], on("S_12", { shield: 2 }), (b) => [b.hit(HERE, 1, "demo", { damage: 0, shields: 1 })]),
  demo("Unit interaction", "hit-barrier", "A hit on a Barrier", "A wave runs over the field from where it was struck, and it shatters.", 1.4, [0.08, 0.2, 0.36], on("S_12", { barrier: true }), (b) => {
    const e = b.hit(HERE, 3, "demo", { damage: 0, stopped: "barrier" });
    b.tok(HERE).barrier = false;
    return [e];
  }),
  destroyed("Bot", "Light breaks through its plating, the tile bursts into solid pieces that fall and burn out."),
  destroyed("Sentinel", "Its shield bursts with it."),
  destroyed("Flare", "The sun in it goes out all at once."),
  destroyed("Sleeper", "Frozen through, it shatters like ice, and the cold rolls out over the board."),
  destroyed("Gyro", "Its rings break and spin off."),
  destroyed("Mecha", "Two blasts, steam out of every joint, its armour flies."),
  demo("Unit interaction", "wreck", "An Omega unit becomes a Wreck", "Fire inside it, WRECK stamped over it, and a column of smoke leaning off in the wind.", 2, [0.1, 0.32, 0.8], on("O_01"), (b) => {
    const w = b.who(HERE);
    b.tok(HERE).wreck = true;
    return [{ kind: "destroyed", ...w, wreck: true }];
  }),
);

// -- Attacks: one card for every weapon --------------------------------------------------------

const attack = (id: string, name: string, note: string, seconds: number, shots: [number, number, number], play: Demo["play"], more: Partial<Demo> = {}): Demo => ({ ...demo("Attacks", id, name, note, seconds, shots, on("S_12"), play), ...more });
type Used = Body<"used">;
/** Fired by a Bay, an Order or a Module. */
const fired = (b: DemoBoard, u: Omit<Used, "kind" | "text">, n = 2): GameEventBody[] => [{ kind: "used", text: "", ...u }, b.hit(HERE, n, u.rule)];
const MOD = 978;
const module = (colour: "Yellow" | "Red" | "Blue", name: string, note: string, shots: [number, number, number]): Demo =>
  attack(`module-${colour.toLowerCase()}`, name, note, 1.8, shots, (b) => fired(b, { what: "module", rule: "module 978", module: MOD, colour }), { panel: { what: "module", label: `${colour} Module`, id: MOD, colour } });
/** A unit's own effect hits another unit. */
const FROM: SectorKey = "1,-1";
const unitShot = (type: string, note: string, shots: [number, number, number]): Demo =>
  attack(`shot-${type.toLowerCase()}`, `${type === "Omega" ? "An" : "A"} ${type}'s effect`, note, 1.7, shots, (b) => [b.hit(HERE, type === "Omega" ? 4 : 2, UNITS[type]!)], {
    set: (b) => {
      b.put(FROM, UNITS[type]!);
      b.put(HERE, type === "Mecha" ? "S_12" : "M_02");
    },
  });
/** Every unit on the board at once. */
const all = (b: DemoBoard, n: number, rule: string): GameEventBody[] => (Object.keys(b.s.field) as SectorKey[]).filter((k) => b.s.tiles[b.s.field[k]!.at(-1) ?? ""]?.faceUp).map((k) => b.hit(k, n, rule));

DEMOS.push(
  attack("mecha-attack", "A Mecha Attacks", "It draws back, burns its drives, rams its target and breaks to pieces on it.", 2.2, [0.24, 0.42, 0.7], (b) => {
    const m = b.who(FROM);
    const t = b.who(HERE);
    b.lift(FROM);
    return [{ kind: "attack", tile: m.tile, unitId: m.unitId, from: FROM, target: t.tile, to: HERE }, b.hit(HERE, 3, "4.2"), { kind: "destroyed", ...m, wreck: false }];
  }, {
    set: (b) => {
      b.put(HERE, "S_12");
      b.put(FROM, "M_07");
    },
  }),
  attack("bay-laser", "Bay: the laser", "A cutting beam from Bay 1 of the first Company; the metal burns under it.", 1.7, [0.3, 0.42, 0.62], (b) => fired(b, { what: "bay", rule: "V1_BAY1", bay: 91 }), { panel: { what: "bay", label: "Bay 1", id: 91 } }),
  attack("bay-rail", "Bay: the rail gun", "Coils light up, the slug is there at once, the air it tore open still glows.", 1.7, [0.29, 0.42, 0.62], (b) => fired(b, { what: "bay", rule: "V2_BAY1", bay: 92 }), { panel: { what: "bay", label: "Bay", id: 92 } }),
  attack("order-missiles", "Order: missiles", "Three missiles on three ways round, one after another on the target.", 1.9, [0.42, 0.6, 0.85], (b) => fired(b, { what: "order", rule: "DEMO_ORDER" }), { panel: { what: "order", label: "Order", id: "DEMO_ORDER" } }),
  module("Yellow", "Yellow Module: ball lightning", "It leaps across, and its arcs bite from corner to corner of the tile.", [0.3, 0.42, 0.6]),
  module("Red", "Red Module: heavy beam", "A beam as wide as a tile's edge, lightning wound round it.", [0.34, 0.46, 0.64]),
  module("Blue", "Blue Module: a fold of space", "It travels out, closes over the unit, crushes it and lets go.", [0.38, 0.54, 0.76]),
  attack("bombing", "Every unit at once", "Bombs from orbit, one for each unit, their marks closing in on the ground.", 2.1, [0.32, 0.5, 0.75], (b) => [{ kind: "used", what: "order", rule: "DEMO_ALL", text: "" }, ...all(b, 1, "DEMO_ALL")], { panel: { what: "order", label: "Order", id: "DEMO_ALL" } }),
  attack("heat-wave", "Heat Wave", "Your own Heat, let out in one breath: the unit stands in the glow and boils.", 1.8, [0.16, 0.34, 0.6], (b) => [b.hit(HERE, 1, "H5")], { panel: { what: "heat", label: "Heat 6" } }),
  attack("mortar", "A Mortar's shell", "High over the board, its shadow under it, and straight down.", 2, [0.6, 0.86, 1.05], (b) => {
    const w = b.who(FROM);
    b.tok(FROM).mortar = 0;
    return [{ kind: "fuse", ...w, fuse: "mortar" }, b.hit(HERE, 2, "6.6")];
  }, {
    set: (b) => {
      b.put(HERE, "M_02");
      b.put(FROM, "S_12", { mortar: 1 });
    },
  }),
  unitShot("Sentinel", "Three knots of plasma wound round each other; the drops burn where they fall.", [0.2, 0.36, 0.58]),
  unitShot("Flare", "A whip of the sun's fire cracks across the board.", [0.16, 0.3, 0.5]),
  unitShot("Sleeper", "Needles of cold; frost runs out over the tile.", [0.16, 0.3, 0.5]),
  unitShot("Gyro", "One of its rings, thrown like a blade; it bites, still spinning, and flies to pieces.", [0.2, 0.38, 0.56]),
  unitShot("Omega", "Space tears between them and closes on its victim.", [0.14, 0.28, 0.5]),
  unitShot("Mecha", "A burst of three shells.", [0.13, 0.28, 0.46]),
  attack("flagship-hit", "Your Flagship is hit", "The unit's own weapon, on its way to your ship; the whole panel shakes.", 1.8, [0.2, 0.36, 0.56], () => [{ kind: "flagship", amount: 2, rule: "S_12" }], { panel: { what: "flagship", label: "Flagship" } }),
  attack("weapon-tractor", "A tractor beam", "Rings of force run back along it; it takes hold of the unit, which is then moved.", 1.7, [0.2, 0.36, 0.6], (b) => [{ kind: "used", what: "bay", rule: "V2_BAY2", bay: 92, text: "" }, ...travel(b, [HERE, "0,2"]).map((e) => ({ ...e, rule: "V2_BAY2" }) as GameEventBody)], { panel: { what: "bay", label: "Bay", id: 92 } }),
  attack("weapon-scan", "A scan", "A fan of light reads the tiles of a sector from edge to edge.", 1.4, [0.3, 0.44, 0.6], (b) => {
    const k: SectorKey = "0,1";
    const t = b.top(k);
    return [{ kind: "used", what: "bay", rule: "V1_BAY3", bay: 93, text: "" }, { kind: "looked", tiles: [{ tile: t, unitId: b.s.tiles[t]!.unitId ?? "B_02", sector: k }], rule: "V1_BAY3" } as unknown as GameEventBody];
  }, { set: () => {}, panel: { what: "bay", label: "Bay 3", id: 93 } }),
);

const EXPOSED: SectorKey[] = ["1,-1", "0,1", "1,1", "-1,2"];
const exposed = (look: Exposure, name: string, note: string, seconds: number, shots: [number, number, number]): Demo => ({
  id: `exposure-${look}`,
  group: "The Overload",
  name: `Exposure: ${name}`,
  note,
  seconds,
  shots,
  exposure: look,
  panel: { what: "end", label: "End the Overload" },
  set: (b) => {
    b.s.phase = "overload";
    b.put(HERE, "S_12");
  },
  play: (b) => EXPOSED.filter((k) => b.s.field[k]).map((k) => b.hit(k, 1, "9.3")),
});
const pressed = (look: EndButton, name: string, note: string): Demo => ({
  id: `end-${look}`,
  group: "The Overload",
  name: `End button: ${name}`,
  note,
  seconds: 2.4,
  shots: [0.08, 0.42, 0.7],
  button: look,
  set: (b) => ((b.s.phase = "overload"), void b.put(HERE, "S_12")),
  play: (b) => ((b.s.phase = "command"), [{ kind: "overload", how: "end" }]),
});
DEMOS.push(
  { id: "overload-start", group: "The Overload", name: "An Overload begins", note: "The light goes out of the board; then a front of fire runs in over it, sector after sector, and beats once in the middle. The space round the board turns with it.", seconds: 2.4, shots: [0.42, 0.72, 1.0], set: (b) => void b.put(HERE, "S_12"), play: (b) => ((b.s.phase = "overload"), (b.tok(HERE).alert = true), [{ kind: "overload", how: "start" }]) },
  { id: "overload-end", group: "The Overload", name: "An Overload ends", note: "Let go from the middle: a cold clean front runs out over the board and takes the fire with it.", seconds: 2.2, shots: [0.16, 0.34, 0.6], set: (b) => ((b.s.phase = "overload"), void b.put(HERE, "S_12")), play: (b) => ((b.s.phase = "command"), [{ kind: "overload", how: "end" }]) },
  exposed("strike", "Strike", "Energy pours out of End the Overload into every unit alone on its plate, until it bursts.", 2.4, [0.5, 1.1, 1.45]),
  exposed("drain", "Drain", "The energy is drawn out of the units into the button.", 2.4, [0.5, 1.1, 1.45]),
  exposed("chain", "Chain", "Lightning leaps from one unit to the next.", 2.4, [0.5, 0.95, 1.4]),
  exposed("nova", "Nova", "A wave of energy rolls out over the Field.", 2, [0.3, 0.65, 1.05]),
  exposed("surge", "Plate surge", "The sector plates themselves flare up under them.", 2.1, [0.4, 0.85, 1.15]),
  pressed("sun", "Sun", "Its flares fall back in; then it throws its fire over the board and the Overload ends."),
  pressed("reactor", "Reactor", "The core draws its light in; the casing opens and a clean cold front runs out."),
  pressed("singularity", "Singularity", "Everything round it is swallowed; then the light it held is let go."),
  pressed("orb", "Plasma orb", "The lightning inside gathers and breaks out through the glass."),
  pressed("hazard", "Hazard", "The lock lets go and the pressure behind it rushes out."),
  pressed("forge", "Forge", "The melt glows white, then sprays over the board and cools as it falls."),
  pressed("gate", "Star gate", "The marks light, the portal opens and light pours through."),
  { id: "ally-drop", group: "Flagship, Heat and energy", name: "Allied Drop", note: "Your Ally's Mecha falls out of the sky on braking jets and lands with all its weight.", seconds: 2.4, shots: [0.3, 0.47, 0.66], set: () => {}, play: (b) => (b.put(HERE, "M_07"), [{ kind: "dropped", ...b.who(HERE) } as GameEventBody]) },
  { id: "overhaul", group: "Flagship, Heat and energy", name: "Overhaul", note: "A line of light reads your Flagship from end to end; sparks fly at each Bay.", seconds: 1.9, shots: [0.3, 0.6, 0.95], panel: { what: "flagship", label: "Flagship" }, set: () => {}, play: () => [{ kind: "overhaul" }] },
  { id: "heat-paid", group: "Flagship, Heat and energy", name: "Heat paid", note: "It pours out of the Heat counter, falls and goes cold.", seconds: 1.3, shots: [0.2, 0.4, 0.62], panel: { what: "heat", label: "Heat" }, set: () => {}, play: () => [{ kind: "heat", amount: 2, rule: "H6" }] },
  { id: "heat-gained", group: "Flagship, Heat and energy", name: "Heat gained", note: "Embers climb out of the Field into the counter.", seconds: 1.4, shots: [0.28, 0.5, 0.75], panel: { what: "heat", label: "Heat" }, set: () => {}, play: () => [{ kind: "heat", amount: 3, rule: "H4", gain: true }] },
  { id: "meltdown", group: "Flagship, Heat and energy", name: "Meltdown", note: "No Heat left: red light beats through every sector, the Field burns at its edges and the Bots begin to crack.", seconds: 3.4, shots: [0.6, 1.3, 2.2], set: (b) => void b.put(HERE, "B_02"), play: () => [{ kind: "meltdown", bots: 2 }] },
  { id: "energy-flight", group: "Flagship, Heat and energy", name: "Energy to a Module", note: "A drop of energy with two strands of sparks wound behind it sinks into its Module.", seconds: 1.4, shots: [0.3, 0.55, 0.86], panel: { what: "module", label: "Module", id: 94, colour: "Blue" }, set: () => {}, play: () => [{ kind: "energy", colour: "Blue", module: 94, auto: true }] },
);

/** What stands on the middle sector before a demo, where it is not the Dark tile itself. */
function before(b: DemoBoard, d: Demo): void {
  if (d.set) return d.set(b);
  const m = /^(alert|wake|drain)-(\w+)/.exec(d.id);
  if (m) b.put(HERE, m[2] === "wreck" ? "O_01" : UNITS[m[2]![0]!.toUpperCase() + m[2]!.slice(1)]!, m[2] === "wreck" ? { wreck: true, alert: true } : { alert: m[1] === "alert" });
  else if (d.id.startsWith("fuse-")) b.put(HERE, "S_12", { [d.id.slice(5)]: 1 });
  else if (d.id === "fizzle") b.put(HERE, "S_12");
}

/** The board before and after the demo's answer. */
export function demoBoards(data: GameData, company: string, d: Demo): { start: GameState; end: GameState } | undefined {
  const f = previewField(data, company);
  if (!f) return undefined;
  f.s.events = [];
  f.s.seen = [];
  const b = new DemoBoard(f.s, data, f.take);
  for (const [k, u] of [
    ["1,-1", "B_02"],
    ["-1,0", "M_07"],
    ["1,1", "S_12"],
    ["-1,2", "G_20"],
    ["0,-1", "P_05"],
  ] as const)
    if (f.s.field[k]) b.put(k, u);
  before(b, d);
  if (d.id.startsWith("reveal-")) {
    // The same tile lies there face down before.
    const e = d.play(b);
    const start = structuredClone(f.s);
    start.tiles[(e[0] as Body<"revealed">).tile]!.faceUp = false;
    return { start, end: withEvents(f.s, e) };
  }
  const start = structuredClone(f.s);
  return { start, end: withEvents(f.s, d.play(b)) };
}
