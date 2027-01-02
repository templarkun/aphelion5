// The gameplay effects (designer 2026-12-25; src/web/battle/): every scene is played from its first moment
// to its last on a stage that only writes down what it is asked to draw. Nothing may be drawn at a place or
// a size that is not a number, the game may not wait long, and nothing goes on for ever.
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { NodeLook, Step } from "../../src/web/anim.js";
import { BURY, buryScene, DESTROY, destroyScene, hitScene, landScene, moveScene, swapScene, teleportScene, tokenScene, turnScene, uncoverScene, wreckScene } from "../../src/web/battle/acts.js";
import { DEMOS, demoBoards, HERE } from "../../src/web/battle/demos.js";
import type { BattleEnv } from "../../src/web/battle/fx.js";
import { touched } from "../../src/web/battle/pictures.js";
import type { Battle, Pic } from "../../src/web/battle/stage.js";
import { type FiredLook, FLIGHT, attackScene, shotScene } from "../../src/web/battle/shots.js";
import { ENERGY, comet, dropScene, heatFlow, meltdown, overhaul, struck, upOnline, upSlot, wayOf } from "../../src/web/battle/house.js";
import { overloadScene } from "../../src/web/battle/phase.js";
import { EXPOSURE, conduit, exposureScene } from "../../src/web/battle/exposure.js";
import { SKY_LOOKS, clearing } from "../../src/web/phaseSky.js";
import { END_BUTTONS, OVERLOADS } from "../../src/web/features.js";
import { chainOrder } from "../../src/web/exposureFx.js";
import { alertScene, fizzleScene, fuseScene, revealScene } from "../../src/web/battle/units.js";
import { gameData } from "../../src/web/data.js";

const TYPES = ["Bot", "Sentinel", "Flare", "Sleeper", "Gyro", "Omega", "Mecha"];
const SPOTS: Record<string, [number, number]> = { "0,0": [300, 300], "0,1": [380, 300], "0,2": [460, 300], "1,0": [340, 230], "1,1": [420, 230] };
const pic = { tex: {}, rect: [1, 1, 0, 0] } as unknown as Pic;

/** A stage that remembers what was drawn and what it was told to let linger. */
function paper(f = 1) {
  const bad: string[] = [];
  let n = 0;
  const loose: { s: number; draw: (t: number) => void }[] = [];
  const num = (what: string, ...x: number[]) => void (x.every(Number.isFinite) || bad.push(`${what}: ${x.join(", ")}`));
  const kinds = new Set<string>();
  const st = {
    now: 0,
    bit(_s: string, kind: string, x: number, y: number, hx: number, hy: number, c: number[], k = 1, o: { rot?: number; seed?: number; p?: number[] } = {}) {
      n++;
      kinds.add(kind);
      num(kind, x, y, hx, hy, k, ...c, o.rot ?? 0, o.seed ?? 0, ...(o.p ?? []));
    },
    slab(s: { x: number; y: number; size: number; piece: (i: number, m: [number, number]) => { d: number[]; q: number[]; s?: number; heat?: number; fade?: number } }) {
      n++;
      for (let i = 0; i < 12; i++) {
        const p = s.piece(i, [Math.cos(i) * 0.5, Math.sin(i) * 0.5]);
        num("slab", s.x, s.y, s.size, ...p.d, ...p.q, p.s ?? 1, p.heat ?? 0, p.fade ?? 1);
        if (Math.abs(Math.hypot(...p.q) - 1) > 1e-3) bad.push(`slab turned by ${p.q}`);
      }
    },
    loose: (s: number, draw: (t: number) => void) => void loose.push({ s, draw }),
  };
  const env: BattleEnv = { st: st as unknown as Battle, at: (k) => ({ x: SPOTS[k]![0], y: SPOTS[k]![1], s: 40, f }), keys: () => Object.keys(SPOTS), face: () => pic, was: () => pic };
  return { env, bad, loose, kinds, count: () => n };
}
const looks = () => {
  const m = new Map<string, NodeLook>();
  return (k: string) => {
    if (!m.has(k)) m.set(k, { dx: 0, dy: 0, scale: 1, scaleX: 1, alpha: 1, rot: 0 });
    return m.get(k)!;
  };
};
const actor = { here: true, move: () => {}, hide: () => {}, pic: () => pic };

/** Every effect once, by name. */
function all(env: BattleEnv): [string, Step][] {
  const out: [string, Step][] = [];
  for (const type of TYPES) {
    out.push([`reveal ${type}`, revealScene(env, { type, sector: "0,1", front: () => pic, back: () => pic, more: true, actor, seed: 3 })]);
    for (const how of ["alert", "wake"] as const) out.push([`${how} ${type}`, alertScene(env, { type, sector: "0,1", how, wreck: false, actor, leaves: false, pic: () => pic, seed: 4 })]);
    out.push([`move ${type}`, moveScene(env, { path: ["0,0", "0,1"], type, actor, seed: 5 })]);
    out.push([`destroyed ${type}`, destroyScene(env, { sector: "0,1", type, pic: () => pic, seed: 6 })]);
  }
  out.push(["wreck alert", alertScene(env, { type: "Omega", sector: "0,1", how: "alert", wreck: true, actor, leaves: true, pic: () => pic, seed: 4 })]);
  out.push(["drain", alertScene(env, { type: "Gyro", sector: "0,1", how: "drain", wreck: false, actor, leaves: true, pic: () => pic, seed: 4 })]);
  for (const kind of ["tick", "mortar", "feedback"] as const) out.push([`fuse ${kind}`, fuseScene(env, { sector: "0,1", kind, actor, seed: 7 })]);
  out.push(["fizzle", fizzleScene(env, { sector: "0,1", type: "Sentinel", seed: 8, actor })]);
  out.push(["walk", moveScene(env, { path: ["0,0", "0,1", "1,1", "0,2"], type: "Mecha", actor, seed: 9 })]);
  out.push(["land", landScene(env, { sector: "0,1", type: "Mecha", actor, seed: 1 })]);
  out.push(["teleport", teleportScene(env, { from: "0,0", to: "0,2", type: "Bot", actor, seed: 2 })]);
  out.push(["swap", swapScene(env, { from: "0,0", to: "0,1", typeA: "Mecha", typeB: "Bot", seed: 2 })]);
  out.push(["turn", turnScene(env, { sector: "0,1", by: -2, type: "Mecha", here: true, seed: 2 })]);
  out.push(["uncover", uncoverScene(env, { sector: "0,1", type: "Gyro", seed: 2 })]);
  for (const nextType of ["Bot", undefined]) out.push([`buried under ${nextType ?? "a Dark tile"}`, buryScene(env, { sector: "0,1", type: "Sentinel", pic: () => pic, bare: () => pic, next: () => pic, nextType, deep: () => pic, tokens: true, alert: true, side: 1, mark: true, seed: 2 })]);
  out.push(["wreck", wreckScene(env, { sector: "0,1", actor, seed: 2 })]);
  for (const change of ["shield", "bioShield", "repair", "barrier", "barrierGone", "tick", "mortar", "feedback", "fuseGone", "alertGone"] as const) out.push([`token ${change}`, tokenScene(env, { sector: "0,1", change, n: 1, boost: false, actor, seed: 3 })]);
  out.push(["boost", tokenScene(env, { sector: "0,1", change: "repair", n: 1, boost: true, actor, seed: 3 })]);
  const hit = { sector: "0,1", type: "Bot", amount: 9, damage: 9, shields: 0, stopped: false, actor, quick: false, from: undefined, shot: false, seed: 3 };
  out.push(["hit", hitScene(env, hit)], ["hit on Shields", hitScene(env, { ...hit, damage: 0, shields: 1, amount: 1, from: { x: 0, y: 0 } })], ["hit on a Barrier", hitScene(env, { ...hit, damage: 0, stopped: true, quick: true })]);
  // Every weapon, at a unit near by, at a field that holds, and from right on top of it.
  for (const look of Object.keys(FLIGHT) as FiredLook[]) {
    const shot = (from: { x: number; y: number }, held: boolean) => shotScene(env, look, { from: () => from, to: () => env.at("0,1"), seed: 5, colour: "#7af4ff", held });
    out.push([`shot ${look}`, shot({ x: 20, y: 90 }, false)], [`shot ${look}, held`, shot({ x: 20, y: 90 }, true)], [`shot ${look}, no way to go`, shot(env.at("0,1"), false)]);
  }
  for (const [dropped, stays] of [[false, false], [true, false], [false, true]] as const) out.push([`Attack ${dropped ? "dropped" : ""} ${stays ? "stays" : ""}`, attackScene(env, { from: "0,0", to: "0,1", actor, dropped, stays, seed: 4 })]);
  out.push(["Allied Drop", dropScene(env, { sector: "0,1", type: "Mecha", actor, seed: 4 })]);
  for (const how of ["start", "end"] as const) out.push([`Overload ${how}`, overloadScene(env, how, { seed: 5 })]);
  return out;
}

/** Exposure of each End the Overload button, at two units. */
const exposures = (env: BattleEnv): [string, Step][] =>
  (Object.keys(EXPOSURE) as (keyof typeof EXPOSURE)[]).map((look) => [look, exposureScene(env, look, { from: () => ({ x: 600, y: 500, r: 50 }), keys: ["0,0", "1,1"], order: chainOrder, seed: 3 })]);

beforeAll(() => {
  const el = () => ({ style: {}, remove() {}, className: "", textContent: "" });
  vi.stubGlobal("document", { createElement: el, body: { append() {} } });
});

describe("Gameplay effects", () => {
  for (const [name, f] of [["flat", 1], ["tilted", 0.7]] as const)
    it(`draws every effect from start to end, board ${name}`, () => {
      const { env, bad, loose, count } = paper(f);
      for (const [what, step] of [...all(env), ...exposures(env)]) {
        const was = count();
        const before = loose.length;
        const look = looks();
        step.start?.();
        for (let p = 0; p <= 1.0001; p += 0.04) step.frame(Math.min(1, p), look);
        step.end();
        for (const l of loose.slice(before)) for (let t = 0; t <= l.s; t += 0.05) l.draw(t);
        expect(bad, what).toEqual([]);
        expect(count() - was, `${what} draws something`).toBeGreaterThan(20);
      }
    });

  it("a Reveal is light only: no dust, steam or smoke (designer 2027-01-02)", () => {
    for (const type of [...TYPES, "uncover"]) {
      const { env, loose, kinds } = paper();
      const step = type === "uncover" ? uncoverScene(env, { sector: "0,1", type: "Gyro", seed: 2 }) : revealScene(env, { type, sector: "0,1", front: () => pic, back: () => pic, more: true, actor, seed: 3 });
      step.start?.();
      for (let p = 0; p <= 1.0001; p += 0.04) step.frame(Math.min(1, p), looks());
      step.end();
      for (const l of loose) for (let t = 0; t <= l.s; t += 0.03) l.draw(t);
      expect(kinds.has("hex"), type).toBe(true);
      expect(kinds.has("smoke") || kinds.has("skirt"), type).toBe(false);
    }
  });

  it("never keeps the game waiting: under a second each, and what lingers is gone within two", () => {
    const { env, loose } = paper();
    for (const [what, step] of all(env)) {
      const legs = what === "walk" ? 3 : 1;
      // A Bury is shown slowly on purpose (designer 2027-01-02: too quick, unclear what happens).
      if (what.startsWith("buried")) expect(step.ms, what).toBe(BURY.s * 1000);
      else expect(step.ms, what).toBeLessThanOrEqual(1100 * legs ** 0.2);
      const n = loose.length;
      step.start?.();
      step.frame(1, looks());
      step.end();
      for (const l of loose.slice(n)) expect(l.s, what).toBeLessThanOrEqual(2);
    }
    expect(DESTROY.wait).toBeLessThan(0.7);
  });

  it("draws what happens round the board: energy, Heat, the Meltdown, the Flagship, Upgrade points", () => {
    const rect = { left: 20, top: 30, width: 200, height: 400 };
    const parts: [string, (env: BattleEnv) => void][] = [
      ["energy", (e) => comet(e.st, { from: { x: 0, y: 0 }, to: { x: 300, y: 200 }, c: ENERGY.Blue!, s: 0.65, wait: 0.2, lift: 60, seed: 2 })],
      ["energy to where it is", (e) => comet(e.st, { from: { x: 5, y: 5 }, to: { x: 5, y: 5 }, c: ENERGY.Red!, s: 0.4, lift: 0, seed: 2, born: true, gone: true })],
      ["Heat paid", (e) => heatFlow(e.st, { x: 300, y: 20 }, 2, false, 5)],
      ["Heat gained", (e) => heatFlow(e.st, { x: 300, y: 20 }, 3, true, 5)],
      ["Meltdown", (e) => meltdown(e, { rect: () => rect, bots: ["0,1"], seed: 4, s: 3.2 })],
      ["Flagship struck", (e) => struck(e.st, rect, 3, 3)],
      ["Overhaul", (e) => overhaul(e.st, rect, [{ x: 50, y: 60 }], 3)],
      ["a point", (e) => upSlot(e.st, { x: 50, y: 60 }, "#7cc4ff", 3)],
      ["an upgrade", (e) => upOnline(e.st, rect, "#ffb347", 3)],
    ];
    for (const [what, go] of parts) {
      const { env, bad, loose, count } = paper();
      go(env);
      expect(loose.length, what).toBeGreaterThan(0);
      for (const l of loose) {
        expect(l.s, what).toBeLessThanOrEqual(3.2);
        for (let t = 0; t <= l.s; t += 0.05) l.draw(t);
      }
      expect(bad, what).toEqual([]);
      expect(count(), what).toBeGreaterThan(20);
    }
    const way = { from: { x: 10, y: 20 }, to: { x: 90, y: 40 }, lift: 30 };
    expect(wayOf(way, 0)).toEqual(way.from);
    expect(wayOf(way, 1).x).toBeCloseTo(90);
    expect(wayOf(way, 1).y).toBeCloseTo(40);
  });

  it("strikes the exposed units within two seconds", () => {
    const { env } = paper();
    for (const [what, step] of exposures(env)) expect(step.ms, what).toBeLessThanOrEqual(1900);
    for (const f of Object.values(EXPOSURE)) expect(f(12)).toBeLessThanOrEqual(1.9);
    // Every button has its own; the Reactor's conduits start at the button and end at the unit, wherever it stands.
    expect(Object.keys(EXPOSURE).sort()).toEqual(END_BUTTONS.map((x) => x.id).sort());
    for (const to of [{ x: 300, y: 40 }, { x: 110, y: 700 }, { x: 100, y: 100 }]) {
      const way = conduit({ x: 100, y: 100 }, to);
      expect([way[0], way.at(-1)]).toEqual([{ x: 100, y: 100 }, to]);
      expect(way.every((q) => Number.isFinite(q.x + q.y))).toBe(true);
    }
  });

  it("fills the space round the board in an Overload, and leaves the board itself clear", () => {
    // Every look of the Overload edge has its own sky.
    expect([...SKY_LOOKS].sort()).toEqual(OVERLOADS.map((x) => x.id).sort());
    const [gw, gh] = [48, 32];
    const m = clearing(960, 640, [{ x: 480, y: 320, s: 60, f: 1 }], gw, gh);
    const at = (x: number, y: number) => m[Math.floor(y * gh) * gw + Math.floor(x * gw)]!;
    expect(Math.abs(at(0.5, 0.5) - at(0.02, 0.02))).toBeGreaterThan(150);
  });

  it("lands every shot in under half a second, and shakes the Flagship once", () => {
    const { env } = paper();
    for (const look of Object.keys(FLIGHT) as FiredLook[]) {
      expect(FLIGHT[look], look).toBeLessThan(0.5);
      let shaken = 0;
      const step = shotScene(env, look, { from: () => ({ x: 0, y: 0 }), to: () => env.at("0,1"), seed: 1, colour: "#ff4d6d", onHit: () => shaken++ });
      step.start?.();
      for (const p of [0.2, 0.6, 1]) step.frame(p, looks());
      step.end();
      step.end();
      expect(shaken, look).toBe(1);
    }
  });

  it("leaves nothing behind when tapped away", () => {
    const { env, loose } = paper();
    for (const [, step] of all(env)) {
      step.start?.();
      step.frame(0.4, looks());
      step.end();
    }
    expect(loose).toEqual([]);
  });

  it("photographs the tiles an answer takes away or moves", () => {
    const e = (x: object) => x as never;
    expect(touched([e({ kind: "moved", from: "0,0", to: "0,1" }), e({ kind: "destroyed", sector: "1,0", wreck: false }), e({ kind: "destroyed", sector: "1,1", wreck: true })])).toEqual(["0,0", "0,1", "1,0"]);
  });

  it("has a made-up board for every effect of the gallery, with what happened on it", () => {
    const data = gameData();
    expect(new Set(DEMOS.map((d) => d.id)).size).toBe(DEMOS.length);
    for (const d of DEMOS) {
      const b = demoBoards(data, "V1", d);
      expect(b, d.id).toBeDefined();
      expect(b!.start.events ?? [], d.id).toEqual([]);
      expect(b!.end.events!.length, d.id).toBeGreaterThan(0);
      expect(b!.start.field[HERE], d.id).toBeDefined();
      expect(d.shots[2], d.id).toBeLessThanOrEqual(d.seconds);
    }
  });
});
