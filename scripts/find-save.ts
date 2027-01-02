/**
 * Plays random legal answers (from seed 1 up) until the game asks a question
 * of the given kind, then writes that game as a save file, for the browser
 * check (scripts/ui-smoke.mjs pastes it in). Usage:
 *   tsx scripts/find-save.ts rows|energy|bubbles|drag|won|prompt:<regex> ... <out.json>
 */
import { readdirSync, writeFileSync } from "node:fs";
import { loadGameData } from "../src/data/nodeLoad.js";
import type { Question } from "../src/engine/questions.js";
import { newRng } from "../src/engine/rng.js";
import { playAnswer, startGame, toSave } from "../src/engine/save.js";
import { emptyProfile } from "../src/engine/state.js";
import { randomAnswer } from "../tests/unit/campaignFuzz.js";
import { abilityTargets, m01Targets, mechaDragPlan } from "../src/web/drag.js";
import type { Game } from "../src/engine/save.js";
import { normalise, planAnswer, planInfo } from "../src/web/modulePlan.js";
import { noUnitToTarget } from "../src/engine/command.js";
import { revealAsk } from "../src/web/revealAsk.js";
import { seenInSector } from "../src/web/seen.js";
import { type GameEvent, newEvents } from "../src/engine/events.js";
import { sectorKeys, sectorOf, sectorState, topTileId } from "../src/engine/field.js";

const data = loadGameData();
/** A Mecha that can be dragged both to a move target and to an Attack target. */
function dragPlanOf(g: Game) {
  const q = g.view.status === "question" ? g.view.question : undefined;
  for (const o of q?.shortcuts ?? []) {
    if (!o.id.startsWith("mecha:") || o.on?.kind !== "unit") continue;
    const plan = mechaDragPlan(data, g, g.view, o.on.id);
    if (plan && plan.targets.some((t) => t.kind === "move") && plan.targets.some((t) => t.kind === "attack")) return plan;
  }
  return undefined;
}
/** The events one shortcut answer would make (tried on a copy; nothing past it). */
function eventsOf(g: Game, id: string): GameEvent[] {
  const res = playAnswer(data, g, { kind: "option", value: id });
  if (res.result.status === "illegal" || res.result.status === "blocked") return [];
  return newEvents(g.view.state.events, res.game.view.state.events);
}
/** The first shortcut whose answer makes events that pass the test (designer 2026-11-09 effects). */
function shortcutWith(q: Question, g: Game, test: (es: GameEvent[]) => boolean, pick: RegExp = /./): string | undefined {
  return (q.shortcuts ?? []).find((o) => pick.test(o.id) && test(eventsOf(g, o.id)))?.id;
}
const revealOf = (type: string) => (q: Question, g: Game) => shortcutWith(q, g, (es) => es.some((e) => e.kind === "revealed" && e.type === type), /^reveal:/) !== undefined;
/** An Order or Bay that hits three or more units at once. */
const areaHit = (es: GameEvent[]) => {
  const n = new Map<string, number>();
  for (const e of es) if (e.kind === "hit") n.set(e.rule ?? "", (n.get(e.rule ?? "") ?? 0) + 1);
  return [...n.values()].some((x) => x >= 3);
};
const FX: Record<string, (q: Question, g: Game) => string | undefined> = {
  area: (q, g) => shortcutWith(q, g, areaHit, /^(order|bay):/),
  drain: (q, g) => shortcutWith(q, g, (es) => es.some((e) => e.kind === "activated" && e.how === "drain"), /^gyro:/),
  heatwave: (q, g) => ((q.shortcuts ?? []).some((o) => o.id === "heatWave") && sectorKeys(g.view.state).some((k) => sectorState(g.view.state, k) === "occupied" && data.units.byId.get(g.view.state.tiles[topTileId(g.view.state, k)!]!.unitId ?? "")?.type === "Bot") ? "heatWave" : undefined),
  // A unit's own effect that hits another unit (designer 2026-11-09: each unit type its own shot).
  unitshot: (q, g) => shortcutWith(q, g, (es) => es.some((e) => e.kind === "hit" && /^[SFPGO]_\d+$/.test(e.rule ?? ""))),
  // Two identical units, and the one that shoots is not the first on the map (designer 2027-01-02: the other one was drawn shooting).
  twins: (q, g) => {
    const s = g.view.state;
    return shortcutWith(q, g, (es) => es.some((e) => e.kind === "hit" && e.by !== undefined && e.sector !== e.by.sector && e.rule === "M_02" && sectorKeys(s).find((k) => sectorState(s, k) === "occupied" && s.tiles[topTileId(s, k)!]!.unitId === "M_02") !== e.by.sector), /^mecha:.*:ability:M_02$/);
  },
  // ... and the damage is then chosen on the Bays (a wrecked Flagship has no choice to make).
  flagship: (q, g) =>
    (q.shortcuts ?? []).find((o) => {
      if (!eventsOf(g, o.id).some((e) => e.kind === "flagship" && /^[A-Z]_\d+$/.test(e.rule))) return false;
      const r = playAnswer(data, g, { kind: "option", value: o.id }).result;
      return r.status === "question" && r.question.kind === "split" && /^Your Flagship takes/.test(r.question.prompt);
    })?.id,
  // Build step 5 looks: a Reveal that starts an Overload, a Boost, tokens placed, an uncovered tile, an Overhaul.
  overloadstart: (q, g) => shortcutWith(q, g, (es) => es.some((e) => e.kind === "overload" && e.how === "start"), /^reveal:/),
  boost: (q, g) => shortcutWith(q, g, (es) => es.some((e) => e.kind === "tokens" && e.boost === true)),
  fuses: (q, g) => shortcutWith(q, g, (es) => es.some((e) => e.kind === "tokens" && (e.change === "tick" || e.change === "mortar" || e.change === "feedback"))),
  // A unit buried, and the tile under it revealed by the same answer or not (designer 2027-01-02).
  // Only the units that bury themselves are tried, and one with no question in between.
  bury: (q, g) =>
    (q.shortcuts ?? []).find((o) => {
      const t = /^alert:([^|]+)/.exec(o.id)?.[1];
      return t !== undefined && /^S_(05|11)$/.test(g.view.state.tiles[t]?.unitId ?? "") && eventsOf(g, o.id).some((e) => e.kind === "buried");
    })?.id,
  uncover: (q, g) => shortcutWith(q, g, (es) => es.some((e) => e.kind === "uncovered")),
  overhaul: (q, g) => ((q.shortcuts ?? []).some((o) => o.id === "overhaul") ? "overhaul" : undefined),
  // An Alert resolved with no effect (its fizzle look, designer 2026-11-10).
  fizzle: (q, g) => shortcutWith(q, g, (es) => es.some((e) => e.kind === "fizzled"), /^alert:/),
};
for (const t of ["Flare", "Omega", "Sentinel", "Gyro", "Sleeper"]) FX[`reveal-${t}`] = (q, g) => (revealOf(t)(q, g) ? shortcutWith(q, g, (es) => es.some((e) => e.kind === "revealed" && e.type === t), /^reveal:/) : undefined);

/** Is the mission under way the last of its Campaign? */
function isFinalMission(g: Game): boolean {
  const camp = data.campaigns.find((c) => c.prefix === g.view.state.campaign);
  const m = camp?.missionById.get(g.view.state.mission);
  return !!camp && !!m && m.number === Math.max(...camp.missions.map((x) => x.number));
}
/** A Bay that moves a unit, and a unit with a picture it can move (designer 2027-01-02: seen with its picture all the way). */
const PAINTED = new Set(readdirSync("art/units/painted").map((f) => f.slice(0, 4)));
function bayMove(q: Question, g: Game): { unit: string; from: string; to: string } | undefined {
  if (q.kind !== "units" || !/^(V1_BAY2|V2_P2A): move which/.test(q.prompt)) return undefined;
  for (const unit of q.options) {
    if (!PAINTED.has(g.view.state.tiles[unit]?.unitId ?? "")) continue;
    const r = playAnswer(data, g, { kind: "units", value: [unit] }).result;
    if (r.status === "question" && r.question.kind === "sectors") return { unit, from: sectorOf(g.view.state, unit)!, to: r.question.options[0]! };
  }
  return undefined;
}
const WANTED: Record<string, (q: Question, g: Game) => boolean> = {
  ...Object.fromEntries(Object.entries(FX).map(([k, f]) => [k, (q: Question, g: Game) => /choose an action/i.test(q.prompt) && f(q, g) !== undefined])),
  // End the Overload offered (its button, designer 2026-11-09).
  endoverload: (q) => (q.shortcuts ?? []).some((o) => o.id === "endOverload"),
  // Round 28: End the Overload with a unit alone on their plates (Exposure, 9.3 step 2).
  exposure: (q, g) => {
    if (!(q.shortcuts ?? []).some((o) => o.id === "endOverload")) return false;
    const res = playAnswer(data, g, { kind: "option", value: "endOverload" });
    if (res.result.status !== "question" || res.game.view.state.phase === "gameEnd" || /Crippled/.test(res.result.question.prompt)) return false;
    // A unit alone at least, and the game goes on.
    return newEvents(g.view.state.events, res.game.view.state.events).filter((e) => e.kind === "hit" && e.rule === "9.3").length >= 1;
  },
  // A Barrier and a Fuse token on the Field at once (drawn as pieces, designer 2026-11-09).
  tokens: (q, g) => {
    const s = g.view.state;
    const tops = sectorKeys(s).filter((k) => sectorState(s, k) === "occupied").map((k) => s.tiles[topTileId(s, k)!]!.tokens);
    return /^Choose an action/.test(q.prompt) && tops.some((t) => t.barrier) && tops.some((t) => t.tick + t.mortar + t.feedback > 0);
  },
  // Strength pips with Shields or Damage on the Field (designer 2026-11-09, unitMarks.ts).
  marks: (q, g) => {
    const s = g.view.state;
    const tops = sectorKeys(s).filter((k) => sectorState(s, k) === "occupied").map((k) => s.tiles[topTileId(s, k)!]!.tokens);
    return /^Choose an action/.test(q.prompt) && tops.some((t) => t.shield > 0) && tops.some((t) => t.damage > 0);
  },
  // Questions asked inside the Field (designer 2026-11-10): Crippled, Overhaul's Module, a yes/no, a sector, energy colours.
  // Allied Drop (7.3): the Ally's Mecha shown in the Field, then dropped (designer 2026-11-20).
  allieddrop: (q) => q.kind === "sectors" && /^Allied Drop: place/.test(q.prompt),
  crippled: (q) => /^Your Flagship is Crippled/.test(q.prompt),
  overhaulmod: (q) => /^Overhaul: put one of your Modules/.test(q.prompt),
  // "Reveal a unit?" answered on the sectors at once (designer 2026-12-27).
  revealask: (q, g) => revealAsk(data, g, q) !== undefined && q.kind === "yesno" && /\(0 /.test(q.prompt),
  yesno: (q, g) => q.kind === "yesno" && (g.view.state.phase === "command" || g.view.state.phase === "overload"),
  sectorpick: (q) => q.kind === "sectors" && q.max === 1 && q.options.length >= 3,
  gain: (q) => q.kind === "split" && q.pick === "reserve",
  /** Gravity Well: the tiles taken are in the hand. */
  gravity: (q) => /^Gravity Well: which tile/.test(q.prompt),
  // A sector holding a tile the player has looked at (round 24: the second hover bubble, the next-tile looks).
  seen: (q, g) => /choose an action/i.test(q.prompt) && seenSector(g) !== undefined,
  // Round 28: an Energy Gyro (G_01-G_09) on the Field at an action menu (its reward Feature).
  gyro: (q, g) => {
    const s = g.view.state;
    return /choose an action/i.test(q.prompt) && sectorKeys(s).some((k) => sectorState(s, k) === "occupied" && /^G_0[1-9]$/.test(s.tiles[topTileId(s, k)!]!.unitId ?? ""));
  },
  // Ready Alerts on the Field (token at the bottom corner and a pulsing rim, designer 2026-11-09).
  alert: (q, g) => /choose an action/i.test(q.prompt) && alertsOnField(g) >= 2,
  // Removing damage from the Flagship (bubbles by the Bays, designer 2026-11-09).
  repair: (q) => q.kind === "split" && /^Remove \d+ damage from your Flagship/.test(q.prompt) && q.buckets.length >= 2,
  // The Upgrade sheet at Mission End with a few points (designer 2026-11-09, step 4).
  upgrade: (q, g) => q.upgrade === true && q.kind === "option" && g.view.state.sheet.upgradePoints >= 3,
  "upgrade-V2": (q, g) => q.upgrade === true && q.kind === "option" && g.view.state.sheet.upgradePoints >= 3 && g.view.state.player.company === "V2",
  // The outro (designer 2026-11-16): the last mission of a Developer-mode game is won and its Upgrade sheet is open;
  // "Done" and "Finish" end the game as a won Campaign.
  won: (q, g) => q.upgrade === true && q.kind === "option" && g.view.state.phase === "missionEnd" && isFinalMission(g),
  // The win celebration (designer 2026-11-20): a Developer-mode game at an action menu of Mission 1 (Eliminate Alpha),
  // where the Developer tool "win this mission" is offered.
  devwin: (q, g) => g.view.state.mission === "C1_M1" && g.view.state.phase === "command" && q.kind === "option" && q.options.some((o) => o.id === "devWin"),
  // Round 25: the route of Mission 2 (2X / 2Y) on its own screen; a Developer-mode game won at once.
  route: (q) => q.kind === "option" && /^Mission \d+: choose a route/.test(q.prompt),
  // A question that chooses one unit, answered on bubbles on the units (designer 2026-11-09).
  pickunit: (q) => q.kind === "units" && q.min === 1 && q.max === 1 && q.options.length >= 2 && !/Attacks/.test(q.prompt),
  // A unit effect that deals damage to one chosen unit (designer 2026-11-16: "1 damage" bubbles crashed).
  pickdamage: (q) => q.kind === "units" && q.min === 1 && q.max === 1 && /^[SFPGO]_\d+: .*damage/i.test(q.prompt) && !/Attacks/.test(q.prompt),
  // ... or several units, with a Confirm bubble.
  pickmany: (q) => q.kind === "units" && q.max >= 2 && q.options.length > q.max,
  baymove: (q, g) => bayMove(q, g) !== undefined,
  // Dragging a Mecha (Program Spec "Interaction and animation"): blue and red targets.
  drag: (_q, g) => dragPlanOf(g) !== undefined,
  // M_03 (designer 2026-11-08): a red target reached only by moving first.
  m03: (q, g) =>
    (q.shortcuts ?? []).some((o) => o.id.startsWith("mecha:") && o.on?.kind === "unit" && g.view.state.tiles[o.on.id]?.unitId === "M_03" && (mechaDragPlan(data, g, g.view, o.on.id)?.targets.some((t) => t.via) ?? false)),
  // M_03 / M_06: the Passive first, then the Attack, in one drag.
  drag2: (q, g) =>
    (q.shortcuts ?? []).some((o) => o.id.startsWith("mecha:") && o.on?.kind === "unit" && (mechaDragPlan(data, g, g.view, o.on.id)?.targets.some((t) => !t.via && t.next?.()) ?? false)),
  rows: (q) => q.rows !== undefined,
  // A Module on the action menu that can be Overclocked (Heat module on; designer 2026-11-08).
  overclock: (q, g) =>
    g.view.state.settings.heatModule &&
    (q.shortcuts ?? []).some((o) => {
      const m = /^module:(\d+)$/.exec(o.id);
      if (!m) return false;
      const id = Number(m[1]);
      return planInfo({ data, state: g.view.state }, id, { id, oc: 0, extra: 0 }).ocNext === "two";
    }),
  // M_01 on the action menu with somewhere to move or Attack (its targets light when tapped).
  // M_01 that can walk through a Dark sector to Attack (designer 2026-11-08).
  m01: (q, g) =>
    g.view.state.phase === "command" &&
    (q.shortcuts ?? []).some((o) => o.id.endsWith(":ability:M_01") && o.on?.kind === "unit" && m01Targets(data, g, o.on.id, "attack").some((t) => t.via)),
  // Trial rule + Heat module: a Power Node's Alert offers its energy or 3 Heat on the unit (designer 2026-11-08).
  node: (q) => (q.shortcuts ?? []).some((o) => /^alert:.*\|heat$/.test(o.id)),
  // A Module or card choosing a Module to put energy on (Harvest Beacon...): energy pop-ups.
  fill: (q) => q.kind === "option" && q.energy !== undefined && !/^Place energy/.test(q.prompt) && Object.keys(q.energy).length >= 2,
  // Energy taken off Modules (S_08, S_13): pop-ups with an outward arrow.
  take: (q) => q.takeEnergy !== undefined,
  // Overload End step 3: claim a met Anomaly card.
  anomaly: (q) => q.kind === "option" && q.options.some((o) => o.on?.kind === "anomaly"),
  // The action menu with no unit on the Field: Bays and Orders that target units are greyed out (designer 2026-11-08).
  nounits: (q, g) => g.view.state.phase === "command" && /^Choose an action/.test(q.prompt) && noUnitToTarget({ data, state: g.view.state }, "V1_BAY1"),
  // Energy from a Flare waiting to be placed: its tokens are dragged onto a Module (build step 3).
  flarechip: (q) => q.kind === "option" && q.energyFrom !== undefined && q.options.some((o) => /^\d+$/.test(o.id)),
  // A Module that can be dragged onto its one target (designer 2026-11-08, build step 3).
  moddrag: (q, g) => moduleDrag(q, g) !== undefined,
  // An Order that can be dragged onto its one target.
  orderdrag: (q, g) => (q.shortcuts ?? []).some((o) => o.on?.kind === "order" && abilityTargets(data, g, { kind: "option", value: o.id }).length > 0),
  // Bay 3 (look at the top tiles of a Dark sector) on the action menu.
  bay3: (q) => (q.shortcuts ?? []).some((o) => o.on?.kind === "bay" && /BAY3$/.test(o.on.ability)),
  // V1's Bay 3 on a sector of 4 or more tiles (3 to put back, a fourth beneath).
  "bay3-V1": (q, g) => g.view.state.player.company === "V1" && (q.shortcuts ?? []).some((o) => o.on?.kind === "bay" && o.on.ability === "V1_BAY3") && sectorKeys(g.view.state).some((k) => (g.view.state.field[k]?.length ?? 0) >= 4 && sectorState(g.view.state, k) === "dark"),
  // Energy on Modules with pop-ups (designer 2026-11-07).
  energy: (q) => q.energy !== undefined && q.kind === "option" && q.options.length >= 2,
  // A unit with three or more actions in its pop-up (bubbles, designer 2026-11-07).
  bubbles: (q) => {
    const per = new Map<string, number>();
    for (const o of q.shortcuts ?? []) if (o.on?.kind === "unit") per.set(o.on.id, (per.get(o.on.id) ?? 0) + 1);
    return [...per.values()].some((n) => n >= 3);
  },
};
function alertsOnField(g: Game): number {
  const s = g.view.state;
  return sectorKeys(s).filter((k) => sectorState(s, k) === "occupied" && s.tiles[topTileId(s, k)!]!.tokens.alert).length;
}
/** A mission with a unit that buries itself (S_05, S_11) somewhere on its Field. */
function buriesItself(g: Game): boolean {
  const s = g.view.state;
  return Object.values(s.field).some((st) => st.some((t) => /^S_(05|11)$/.test(s.tiles[t]!.unitId ?? "")));
}
/** The first Module on the action menu with drag targets (its plan: no Overclock, no extra), and those targets. */
function moduleDrag(q: Question, g: Game): { id: number; targets: string[] } | undefined {
  for (const o of q.shortcuts ?? []) {
    if (o.on?.kind !== "module") continue;
    const id = o.on.id;
    const plan = normalise({ data, state: g.view.state }, { id, oc: 0, extra: 0 });
    const t = abilityTargets(data, g, { kind: "option", value: o.id }, (qq) => planAnswer(qq, plan));
    if (t.length) return { id, targets: t.map((x) => x.sector) };
  }
  return undefined;
}
function seenSector(g: Game): string | undefined {
  return Object.keys(g.view.state.field).find((k) => seenInSector(g.view.state, k).some((r) => r.unitId));
}
const [what = "rows", out = "save.json"] = process.argv.slice(2);
// "prompt:<words>": any question whose prompt fits (a regular expression).
const wanted = what.startsWith("prompt:") ? (q: Question) => new RegExp(what.slice(7)).test(q.prompt) : WANTED[what];
if (!wanted) throw new Error(`unknown question kind ${what}`);
for (let seed = 1; seed < 400; seed++) {
  const r = newRng(seed * 7 + 1);
  // The Upgrade sheet: a Developer-mode game, won at once with the Developer shortcut.
  const dev = what.startsWith("upgrade") || what === "won" || what === "devwin" || what === "route" || what === "bury";
  let g = startGame(data, { seed, date: "2026-11-07", profile: emptyProfile(), developerMode: dev, autoAnswer: true });
  for (let n = 0; n < 400 && g.view.status === "question"; n++) {
    const q = g.view.question;
    if (wanted(q, g)) {
      writeFileSync(out, JSON.stringify(toSave(g, g.view.state.profile)));
      if (what.startsWith("drag") || what === "m03" || what === "m01") {
        // Beside the save: the Mecha to drag and its targets (for the browser check).
        for (const o of q.shortcuts ?? []) {
          if (!o.id.startsWith("mecha:") || o.on?.kind !== "unit") continue;
          const plan =
            what === "m01"
              ? g.view.state.tiles[o.on.id]?.unitId === "M_01"
                ? { unitId: "M_01", tile: o.on.id, from: g.view.state.field && Object.keys(g.view.state.field).find((k) => g.view.state.field[k]!.includes(o.on!.kind === "unit" ? o.on!.id : "")), targets: m01Targets(data, g, o.on.id, "attack").filter((t) => t.via) }
                : undefined
              : mechaDragPlan(data, g, g.view, o.on.id);
          if (what === "m01" && !plan?.targets.length) continue;
          if (!plan || !(what === "drag" ? plan === dragPlanOf(g) || dragPlanOf(g)?.tile === plan.tile : what === "m03" ? plan.unitId === "M_03" && plan.targets.some((t) => t.via) : what === "m01" ? true : plan.targets.some((t) => !t.via && t.next?.()))) continue;
          const targets = plan.targets.map((t) => ({ sector: t.sector, kind: t.kind, via: t.via, answers: t.answers, next: t.next?.()?.targets.map((x) => x.sector) }));
          writeFileSync(`${out}.plan.json`, JSON.stringify({ unitId: plan.unitId, from: plan.from, targets }));
          break;
        }
      }
      if (what === "flarechip" && q.kind === "option") {
        const id = q.options.find((o) => /^\d+$/.test(o.id))!.id;
        writeFileSync(`${out}.plan.json`, JSON.stringify({ module: id, colour: q.energy![id] }));
      }
      if (FX[what]) writeFileSync(`${out}.plan.json`, JSON.stringify({ shortcut: FX[what]!(q, g) }));
      if (what === "bury") {
        const shortcut = FX.bury!(q, g)!;
        const e = eventsOf(g, shortcut).find((x) => x.kind === "buried");
        writeFileSync(`${out}.plan.json`, JSON.stringify({ shortcut, sector: e?.kind === "buried" ? e.sector : "" }));
      }
      if (what === "twins") {
        const shortcut = FX.twins!(q, g)!;
        const e = eventsOf(g, shortcut).find((x) => x.kind === "hit" && x.by);
        writeFileSync(`${out}.plan.json`, JSON.stringify({ shortcut, from: e?.kind === "hit" ? e.by!.sector : "" }));
      }
      if (what === "seen") {
        const st = g.view.state;
        // Round 25: Dark or Cleared sectors with nothing looked at (the mouse shows no card there).
        const plain = Object.keys(st.field).filter((k) => !st.field[k]!.some((t) => st.tiles[t]!.faceUp) && seenInSector(st, k).length === 0);
        writeFileSync(`${out}.plan.json`, JSON.stringify({ sector: seenSector(g), rows: seenInSector(st, seenSector(g)!), plain, dark: !st.tiles[st.field[seenSector(g)!]!.at(-1)!]!.faceUp, total: st.field[seenSector(g)!]!.length }));
      }
      if (what === "baymove") writeFileSync(`${out}.plan.json`, JSON.stringify(bayMove(q, g)));
      if (what === "moddrag") writeFileSync(`${out}.plan.json`, JSON.stringify(moduleDrag(q, g)));
      if (what === "orderdrag") {
        const o = (q.shortcuts ?? []).find((x) => x.on?.kind === "order" && abilityTargets(data, g, { kind: "option", value: x.id }).length > 0)!;
        writeFileSync(`${out}.plan.json`, JSON.stringify({ id: o.on!.kind === "order" ? o.on!.id : "", targets: abilityTargets(data, g, { kind: "option", value: o.id }).map((x) => x.sector) }));
      }
      console.log(`${out}: seed ${seed}, after ${n} answers: ${q.prompt}`);
      process.exit(0);
    }
    let a = randomAnswer(r, q);
    if (dev && q.kind === "option" && /^Choose your Company/.test(q.prompt)) a = { kind: "option", value: what === "upgrade-V2" ? "V2" : "V1" };
    // The V1 ship's Bay 3 (put the tiles back one by one, designer 2026-11-16).
    if (what === "bay3-V1" && q.kind === "option" && /^Choose your Company/.test(q.prompt)) a = { kind: "option", value: "V1" };
    if (dev && q.kind === "option" && q.options.some((o) => o.id === "devWin") && !(what === "bury" && buriesItself(g))) a = { kind: "option", value: "devWin" };
    // On the way to the last mission: leave every Upgrade sheet at once.
    if ((what === "won" || what === "route" || what === "bury") && q.upgrade) a = q.kind === "yesno" ? { kind: "yesno", value: true } : { kind: "option", value: "done" };
    if (what === "won" && q.kind === "option" && /^Choose your Company/.test(q.prompt)) a = { kind: "option", value: "V1" };
    for (let k = 0; k < 30 && a.kind === "option" && a.value === "concede"; k++) a = randomAnswer(r, q);
    if (what === "bury" && q.shortcuts && buriesItself(g)) {
      const go = q.shortcuts.filter((o) => o.id.startsWith("reveal:"));
      if (go.length) a = { kind: "option", value: go[Math.floor(seed + n) % go.length]!.id };
    }
    // Crippled: never Overhaul, Reveal as much as possible (the Flagship takes damage sooner).
    if (what === "crippled" && q.kind === "option" && q.shortcuts) {
      const rev = q.shortcuts.filter((o) => o.id.startsWith("reveal:"));
      if (rev.length) a = { kind: "option", value: rev[0]!.id };
      for (let k = 0; k < 30 && a.kind === "option" && (a.value === "concede" || a.value === "overhaul"); k++) a = randomAnswer(r, q);
    }
    const res = playAnswer(data, g, a);
    if (res.result.status === "illegal" || res.result.status === "blocked") break;
    g = res.game;
  }
}
throw new Error(`no game reached a ${what} question`);
