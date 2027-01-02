/**
 * Engine events (Program Spec "Interaction and animation" > "How it is built"):
 * each change on the board is reported as an event, for the animations.
 * Events change no rule; these tests only check what is reported.
 */
import { describe, expect, it } from "vitest";
import { commandStep } from "../../src/engine/command.js";
import { type GameEvent, newEvents } from "../../src/engine/events.js";
import { bury, move, openNeighbours } from "../../src/engine/moves.js";
import { boost, dealHit, placeBarrier, placeFuse, setOffFuses } from "../../src/engine/tokens.js";
import { startOverload } from "../../src/engine/command.js";
import { turn } from "../../src/effects/kit.js";
import { topTileId } from "../../src/engine/field.js";
import { commandMecha } from "../../src/engine/mecha.js";
import { scenarioState } from "../../src/engine/scenario.js";
import { resolveAlert } from "../../src/engine/alerts.js";
import { gainHeat, payHeat } from "../../src/engine/heat.js";
import { A, at, data, given, play, withModules } from "./helpers.js";

const kinds = (es: readonly GameEvent[] | undefined) => (es ?? []).map((e) => e.kind);

describe("engine events", () => {
  it("Heat gained and paid are reported, gains marked (designer 2026-11-10, screen only); none when no Heat is gained", () => {
    const s0 = given("T_TOK_01");
    s0.settings.heatModule = true;
    s0.player.heat = 8;
    s0.supply.heat = 2;
    // eslint-disable-next-line require-yield
    const { state } = play(s0, function* (c) {
      gainHeat(c, 3, "H4");
      gainHeat(c, 1, "H6");
      payHeat(c, 1, "H5");
    });
    expect(state.events!.map((e) => (e.kind === "heat" ? [e.amount, e.rule, e.gain ?? false] : e.kind))).toEqual([
      [2, "H4", true],
      [1, "H5", false],
    ]);
  });

  it("a Feedback token going off reports it, then the damage coming at the Flagship (designer 2026-11-09, screen only)", () => {
    const s0 = given("T_TOK_01", "(0,0): B_02[FB]");
    const id = at(s0, "0,0");
    const { state } = play(s0, (c) => setOffFuses(c), [A.split({ bay1: 1 })]);
    expect(kinds(state.events)).toEqual(["fuse", "flagship"]);
    expect(state.events![0]).toMatchObject({ tile: id, sector: "0,0", fuse: "feedback" });
    expect(state.events![1]).toMatchObject({ amount: 1, rule: "6.6" });
  });

  it("a hit reports the damage placed and the Shields removed", () => {
    const s0 = given("T_TOK_01");
    const id = at(s0, "0,0");
    const { state } = play(s0, (c) => dealHit(c, id, 2));
    expect(state.events).toEqual([{ seq: 1, kind: "hit", tile: id, unitId: "B_02", type: "Bot", sector: "0,0", amount: 2, damage: 1, shields: 1, rule: "6.1" }]);
  });

  it("a Bay reports that it was used, and its hit names it as its rule (weapon looks, build step 3)", () => {
    const s0 = given("T3_BAY_01");
    const { state } = play(s0, (c) => commandStep(c), [A.option("useBay"), A.option("V1_BAY1"), A.units(at(s0, "0,1"))]);
    expect(kinds(state.events)).toEqual(["used", "hit"]);
    expect(state.events![0]).toMatchObject({ what: "bay", rule: "V1_BAY1", bay: 1 });
    expect(state.events![1]).toMatchObject({ rule: "V1_BAY1", sector: "0,1" });
  });

  it("a Module run reports its colour, and its hit names it", () => {
    const s0 = withModules(given("T6_PAY_05"), [[6, true, { Yellow: 2 }]]);
    const { state } = play(s0, (c) => commandStep(c), [A.option("runModule")]);
    const used = state.events!.find((e) => e.kind === "used");
    expect(used).toMatchObject({ what: "module", module: 6, colour: "Yellow", rule: "Module 6" });
    expect(state.events!.filter((e) => e.kind === "hit").every((e) => e.kind === "hit" && e.rule === "Module 6")).toBe(true);
  });

  // Designer 2027-01-02: of two identical units, the shot was drawn from the other one.
  for (const [me, other, target] of [["0,0", "1,0", "0,1"], ["1,0", "0,0", "1,1"]] as const)
    it(`a unit's own effect names the very unit that used it, also with an identical one on the Field (M_02 in ${me})`, () => {
      const s0 = scenarioState(data(), "M1", "(0,0): M_02 > fd. (1,0): M_02 > fd. (0,1): O_02 > fd. (1,1): O_02 > fd.");
      const mecha = at(s0, me);
      const { state } = play(s0, (c) => commandMecha(c, mecha, "command", "ability:M_02"));
      const hits = state.events!.filter((e) => e.kind === "hit");
      expect(hits.some((e) => e.sector === target)).toBe(true);
      for (const e of hits) expect(e).toMatchObject({ rule: "M_02", by: { tile: mecha, sector: me } });
      expect(at(state, other)).toBeDefined(); // the other one is still there
    });

  it("of two identical Sentinels, the damage coming at the Flagship names the one whose Alert is resolved", () => {
    const s0 = scenarioState(data(), "M1", "Overload under way. (0,0): S_01[AL] > fd. (1,0): S_01[AL] > fd.");
    for (const k of ["0,0", "1,0"]) {
      const { state } = play(s0, (c) => resolveAlert(c, at(s0, k)), [A.split({ bay3: 1 })]);
      expect(state.events!.find((e) => e.kind === "flagship")).toMatchObject({ rule: "S_01", by: { tile: at(s0, k), sector: k } });
    }
  });

  it("a hit that brings Strength to 0 reports the hit, then the unit destroyed", () => {
    const s0 = given("T_TOK_01");
    const id = at(s0, "0,0");
    const { state } = play(s0, (c) => dealHit(c, id, 3));
    expect(kinds(state.events)).toEqual(["hit", "destroyed"]);
    expect(state.events![1]).toMatchObject({ tile: id, sector: "0,0", wreck: false });
  });

  it("a Move reports where from and where to", () => {
    const s0 = given("T_TOK_01");
    const id = at(s0, "0,0");
    // Clear (1,0) so there is somewhere to go.
    s0.piles.discard.push(...s0.field["1,0"]!);
    s0.field["1,0"] = [];
    const to = openNeighbours({ data: data(), state: s0 }, id)[0]!;
    expect(to).toBe("1,0");
    const { state } = play(s0, function* (c) {
      move(c, id, to);
    });
    expect(state.events).toEqual([{ seq: 1, kind: "moved", tile: id, unitId: "B_02", from: "0,0", to, how: "move", rule: "glossary" }]);
  });

  it("a Reveal of a Power Node reports the reveal, then each energy placed; one Module only: placed by itself", () => {
    const s = withModules(given("T3_REV_05"), [
      [1, true],
      [2, true],
      [26, true],
      [51, true],
      [52, true],
    ]);
    const { state } = play(s, (c) => commandStep(c), [A.option("reveal"), A.option("52"), A.option("1")]);
    const flare = topTileId(s, "0,1")!;
    // A Flare Reveal also starts an Overload (4.6, 9.1), reported last (step 5).
    expect(kinds(state.events)).toEqual(["revealed", "energy", "energy", "energy", "overload"]);
    expect(state.events![0]).toMatchObject({ kind: "revealed", tile: flare, sector: "0,1", type: "Flare" });
    // Red goes to the one ready Red Module by itself; then Blue and Yellow in the player's order.
    expect(state.events!.slice(1, 4)).toMatchObject([
      { colour: "Red", module: 26, from: flare, auto: true },
      { colour: "Blue", module: 52, from: flare, auto: false },
      { colour: "Yellow", module: 1, from: flare, auto: false },
    ]);
  });

  it("newEvents gives only events newer than the board before; none when going back (Undo)", () => {
    const s0 = given("T_TOK_01");
    const id = at(s0, "0,0");
    const a = play(s0, (c) => dealHit(c, id, 1)).state;
    const b = play(a, (c) => dealHit(c, id, 1)).state;
    expect(newEvents(a.events, b.events).map((e) => e.seq)).toEqual([2]);
    expect(newEvents(b.events, a.events)).toEqual([]);
    expect(newEvents(undefined, a.events)).toHaveLength(1);
  });

  it("a Boost reports a Shield gained, or a Damage token removed (step 5, screen only)", () => {
    const s0 = given("T_TOK_01");
    const id = at(s0, "0,0");
    const a = play(s0, (c) => boost(c, [id], "6.2")).state;
    expect(a.events).toEqual([{ seq: 1, kind: "tokens", tile: id, unitId: "B_02", sector: "0,0", change: "shield", n: 1, boost: true, rule: "6.2" }]);
    const hurt = play(s0, (c) => dealHit(c, id, 2)).state;
    const b = play(hurt, (c) => boost(c, [id], "6.2")).state;
    expect(newEvents(hurt.events, b.events)).toMatchObject([{ kind: "tokens", change: "repair", boost: true }]);
  });

  it("Barriers and Fuse tokens placed are reported", () => {
    const s0 = given("T_TOK_01");
    const id = at(s0, "0,0");
    const { state } = play(s0, function* (c) {
      placeBarrier(c, id, "4.5");
      placeFuse(c, id, "mortar", "X");
    });
    expect(state.events).toMatchObject([
      { kind: "tokens", change: "barrier", rule: "4.5" },
      { kind: "tokens", change: "mortar", rule: "X" },
    ]);
  });

  it("a turn reports the sides turned, clockwise", () => {
    const s0 = given("T_TOK_01");
    const id = at(s0, "0,0");
    const { state } = play(s0, function* (c) {
      turn(c, id, 2, "E10");
    });
    expect(state.events).toEqual([{ seq: 1, kind: "turned", tile: id, unitId: "B_02", sector: "0,0", by: 2, rule: "E10" }]);
  });

  it("an Overload start is reported before its Alert tokens", () => {
    const s0 = given("T_TOK_01");
    const { state } = play(s0, function* (c) {
      startOverload(c);
    });
    expect(kinds(state.events)[0]).toBe("overload");
    expect(state.events![0]).toMatchObject({ how: "start" });
  });

  it("an Alert whose effect changes nothing reports a fizzle after the unit acts (designer 2026-11-10, screen only)", () => {
    // S_02: remove 1 damage from each adjacent unit. Nothing adjacent is damaged.
    const s0 = given("T_TOK_01", "(0,0): S_02[AL]");
    const id = at(s0, "0,0");
    const { state } = play(s0, (c) => resolveAlert(c, id));
    expect(kinds(state.events)).toEqual(["activated", "fizzled"]);
    expect(state.events![1]).toMatchObject({ tile: id, unitId: "S_02", sector: "0,0" });
  });

  it("an Alert whose effect does something reports no fizzle", () => {
    const s0 = given("T_TOK_01", "(0,0): S_02[AL]. (0,1): B_02[D1].");
    const id = at(s0, "0,0");
    const { state } = play(s0, (c) => resolveAlert(c, id));
    expect(kinds(state.events)).toContain("tokens");
    expect(kinds(state.events)).not.toContain("fizzled");
  });

  it("a Bury reports the unit, what it lost and the tile now on top, which is named only when it lies face up (designer 2027-01-02)", () => {
    const s0 = given("T_TOK_01", "(0,0): S_02[AL] > fd:B_01 > fd. (0,1): B_02 > B_01.");
    const [a, b] = [at(s0, "0,0"), at(s0, "0,1")];
    const beneath = s0.field["0,0"]!.at(-2)!;
    // eslint-disable-next-line require-yield
    const { state } = play(s0, function* (c) {
      bury(c, a, "F_10");
      bury(c, b, "F_10");
    });
    expect(kinds(state.events)).toEqual(["buried", "buried", "uncovered"]);
    expect(state.events![0]).toMatchObject({ tile: a, unitId: "S_02", type: "Sentinel", sector: "0,0", tokens: true, alert: true, deeper: 1, rule: "F_10" });
    expect((state.events![0] as { beneath: object }).beneath).toEqual({ tile: beneath });
    expect(topTileId(state, "0,0")).toBe(beneath);
    expect(state.events![1]).toMatchObject({ tile: b, beneath: { unitId: "B_01", type: "Bot" }, tokens: false, alert: false, deeper: 0 });
  });

  it("a Bury with nothing beneath does nothing and reports nothing", () => {
    const s0 = given("T_TOK_01", "(0,0): S_02[AL].");
    const id = at(s0, "0,0");
    // eslint-disable-next-line require-yield
    const { state } = play(s0, function* (c) {
      bury(c, id);
    });
    expect(kinds(state.events)).toEqual([]);
  });
});
