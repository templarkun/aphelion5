/**
 * Engine events (Program Spec "Interaction and animation" > "How it is built").
 *
 * Besides the log text, the engine reports each change on the board as an
 * event, so the screen can animate it. Events are written by the building
 * blocks (move, swap, reveal, hit, destroy, energy placed); they change no
 * rule. They live in the state next to the log, each with a running number
 * (`seq`), and only the most recent ones are kept.
 */

import { type ActingUnit, type Ctx, sectorOf } from "./field.js";
import type { EnergyColour } from "../data/units.js";
import type { GameState, SectorKey, TileId } from "./state.js";
import type { FuseKind } from "./rules.js";

export type GameEventBody =
  /** A unit went from one sector to another (Move, Teleport, Jump...). */
  | { kind: "moved"; tile: TileId; unitId: string; from: SectorKey; to: SectorKey; how: "move" | "teleport"; rule?: string }
  | { kind: "swapped"; a: TileId; b: TileId; from: SectorKey; to: SectorKey; rule?: string }
  /** The top tile of a Dark sector was flipped face up (8.5). */
  | { kind: "revealed"; tile: TileId; unitId: string; type: string; sector: SectorKey }
  /** A hit landed (6.1): `damage` Damage tokens placed, `shields` Shield or Bio-shield tokens removed; or a Barrier stopped it. `by`: the unit whose own effect dealt it, and where it was then. */
  | { kind: "hit"; tile: TileId; unitId: string; type: string; sector: SectorKey; amount: number; damage: number; shields: number; stopped?: "barrier"; rule?: string; by?: ActingUnit }
  /**
   * A Bay, an Order or a Module starts its effect (8.6, 8.7). `rule` is what its hits and moves name as
   * their rule, so the screen can draw them from it (Program Spec "Weapon and aura looks").
   */
  | { kind: "used"; what: "bay" | "order" | "module"; rule: string; bay?: number; module?: number; colour?: EnergyColour; text: string }
  /** A unit was destroyed (3.3): it left the Field, or stayed as a Wreck (4.8). */
  | { kind: "destroyed"; tile: TileId; unitId: string; type: string; sector: SectorKey; wreck: boolean }
  /** A Mecha Attacks (4.2): reported before the hit, so the screen can show the Mecha go first. */
  | { kind: "attack"; tile: TileId; unitId: string; from: SectorKey; target: TileId; to: SectorKey }
  /** Your Flagship is about to take damage (5.2), from `rule` (a unit's id, a Fuse token...). Shown before the Bays are chosen. */
  | { kind: "flagship"; amount: number; rule: string; by?: ActingUnit }
  /**
   * A unit acts (designer 2026-11-09, for its particle effect): a Sleeper wakes (4.4, no Dark sector
   * left: `wake`) or its Alert is resolved (`alert`); a Gyro is drained (4.3, `drain`), before its effect.
   */
  | { kind: "activated"; tile: TileId; unitId: string; type: string; sector: SectorKey; how: "wake" | "alert" | "drain"; wreck?: true }
  /** A resolved Alert's effect changed nothing on the board (designer 2026-11-10, its fizzle look; screen only). */
  | { kind: "fizzled"; tile: TileId; unitId: string; type: string; sector: SectorKey }
  /** A Fuse token goes off (6.6), before its effect. */
  | { kind: "fuse"; tile: TileId; unitId: string; sector: SectorKey; fuse: FuseKind }
  /** Heat tokens paid back to the Supply (H5, H7). */
  /** Heat paid back to the Supply; with `gain`, Heat gained (H1). */
  | { kind: "heat"; amount: number; rule: string; gain?: true }
  /** H7 Meltdown happens: no Heat token left to prevent it. `bots`: Bots it hits. */
  | { kind: "meltdown"; bots: number }
  /** The player looked at face-down tiles (a Bay, a Module...): shown to them, in this order (top first). */
  | { kind: "looked"; rule?: string; tiles: { tile: TileId; unitId: string; sector?: SectorKey | undefined }[] }
  /** A unit turned (E10, 3.7): `by` sides, clockwise when positive (step 5, screen only). */
  | { kind: "turned"; tile: TileId; unitId: string; sector: SectorKey; by: number; rule?: string }
  /**
   * Tokens on a unit changed (step 5, screen only): a Shield or Bio-shield gained, a Damage token removed
   * ("repair"), a Barrier or Fuse token placed or removed, an Alert cancelled. `boost`: by a Boost (6.2).
   */
  | { kind: "tokens"; tile: TileId; unitId: string; sector: SectorKey; change: TokenChange; n: number; boost?: boolean; rule?: string }
  /** An Overload starts (9.1) or ends (9.2, before Overload End's steps). */
  | { kind: "overload"; how: "start" | "end" }
  /** An Overhaul (8.8): the Flagship is repaired and the Reserve refilled. */
  | { kind: "overhaul" }
  /** A face-up tile is uncovered (3.4): the tile above left, no Reveal. */
  | { kind: "uncovered"; tile: TileId; unitId: string; type: string; sector: SectorKey }
  /**
   * A unit was buried (glossary): its tokens went back, then it changed places with the tile right beneath it, both
   * keeping their faces. `beneath`: that tile, now on top; its unit only when it lies face up. `tokens`: it lost
   * some; `alert`: an Alert among them. `deeper`: tiles under those two. Screen only (designer 2027-01-02).
   */
  | { kind: "buried"; tile: TileId; unitId: string; type: string; sector: SectorKey; beneath: { tile: TileId; unitId?: string; type?: string }; tokens: boolean; alert: boolean; deeper: number; rule?: string }
  /** Allied Drop (7.3): the Ally's Mecha is put on its Dark sector (display only, designer 2026-11-20). */
  | { kind: "dropped"; tile: TileId; unitId: string; sector: SectorKey }
  /** One energy went onto a Module (4.6, 5.3). `auto`: it went there by itself (only one Module could take it). */
  | { kind: "energy"; colour: EnergyColour; module: number; from?: TileId | undefined; auto: boolean }
  /**
   * The mission objective is met and the mission is won (8.2), just before Mission End (designer 2026-11-20:
   * the mission celebration plays then; screen only). `dev`: by the Developer tool "win this mission".
   */
  | { kind: "won"; dev?: true };

export type TokenChange = "shield" | "bioShield" | "repair" | "barrier" | "barrierGone" | "tick" | "mortar" | "feedback" | "fuseGone" | "alertGone";

export type GameEvent = GameEventBody & { seq: number };

/** How many recent events the state keeps (enough for the longest single answer). */
const KEEP = 400;

/** Which unit a hit comes from: the one whose own effect is running, where it is now (or was last, if it has left the Field). */
function actorOf(c: Ctx, e: GameEventBody): { by?: ActingUnit } {
  if (!c.actor || (e.kind !== "hit" && e.kind !== "flagship")) return {};
  c.actor.sector = sectorOf(c.state, c.actor.tile) ?? c.actor.sector;
  return { by: { ...c.actor } };
}

export function emit(c: Ctx, e: GameEventBody): void {
  const list = (c.state.events ??= []);
  const seq = (list[list.length - 1]?.seq ?? 0) + 1;
  list.push({ ...e, ...actorOf(c, e), seq } as GameEvent);
  if (list.length > KEEP) list.splice(0, list.length - KEEP);
  tally(c.state, e);
}

/**
 * The numbers of the whole game (designer 2026-11-17): shown on the Campaign Debrief at Game End,
 * and kept for a statistics and achievements page planned for later. Counted from the events
 * above, so they change no rule. A save is its start and its answers: the numbers are counted
 * again whenever a game is loaded or undone, older saves included.
 */
export interface GameStats {
  /** Overloads started (9.1). */
  overloads: number;
  /** Times each Module was run (8.6), by Module id. */
  moduleRuns: Record<number, number>;
  /** Units destroyed (3.3), by type ("Bot", "Sentinel", "Omega" ...). A Wreck counts once, when it is made (4.8). */
  destroyed: Record<string, number>;
  /** Alerts resolved (6.5), by type: a unit "triggered" (Omega, Sentinel, Flare, Sleeper on the Debrief) is its Alert resolved (its effect carried out). Wrecks not counted. */
  triggered: Record<string, number>;
  /** Gyros drained (4.3), in the Command phase or by an Alert. */
  drained: number;
}

export function newStats(): GameStats {
  return { overloads: 0, moduleRuns: {}, destroyed: {}, triggered: {}, drained: 0 };
}

function tally(s: GameState, e: GameEventBody): void {
  const st = (s.stats ??= newStats());
  switch (e.kind) {
    case "overload":
      if (e.how === "start") st.overloads++;
      break;
    case "used":
      if (e.what === "module" && e.module !== undefined) st.moduleRuns[e.module] = (st.moduleRuns[e.module] ?? 0) + 1;
      break;
    case "destroyed":
      st.destroyed[e.type] = (st.destroyed[e.type] ?? 0) + 1;
      break;
    case "activated":
      if (e.how === "drain") st.drained++;
      else if (e.how === "alert" && !e.wreck) st.triggered[e.type] = (st.triggered[e.type] ?? 0) + 1;
      break;
  }
}

/** The events in `after` that are newer than everything in `before` (none when going back, as after Undo). */
export function newEvents(before: readonly GameEvent[] | undefined, after: readonly GameEvent[] | undefined): GameEvent[] {
  const last = before?.[before.length - 1]?.seq ?? 0;
  return (after ?? []).filter((e) => e.seq > last);
}
