/**
 * When the celebrations play (designer 2026-11-20; pieces.ts). Read from the game and its events
 * only; nothing here changes the game.
 *
 * - The kill: the `destroyed` event that brings the named Omega units destroyed this mission (those
 *   in the Trophy pile and those still on the Field as Wrecks, 4.8) to the objective's number (8.2).
 * - The win: the `won` event (the objective met, 8.2). The board is shown as it was at that moment
 *   (before Mission End collects the Field), worked out again from the answer that won.
 */

import type { GameData } from "../../data/index.js";
import { type GameEvent, newEvents } from "../../engine/events.js";
import type { Answer } from "../../engine/questions.js";
import type { Game } from "../../engine/save.js";
import { type SessionView, answerSession } from "../../engine/session.js";
import { SALVAGE_CLEARED, SALVAGE_NODES } from "../../engine/command.js";
import { sectorKeys, sectorOf, sectorState } from "../../engine/field.js";
import type { GameState, TileId } from "../../engine/state.js";
import { KILL_PIECES, type Piece, SALVAGE_PIECES, WIN_PIECES, pickPiece } from "./pieces.js";

export type Objective = { type: "salvage" } | { type: "eliminate"; target: string; count: number };

/** The objective of the mission under way (8.2). */
export function objectiveOf(data: GameData, s: GameState): Objective | undefined {
  const m = data.campaigns.find((c) => c.prefix === s.campaign)?.missionById.get(s.mission);
  return m?.objective;
}

/** "Alpha" for O_01 (the unit list's role "Alpha unit"). */
export function omegaName(data: GameData, unitId: string): string {
  return (data.units.byId.get(unitId)?.role ?? unitId).replace(/ unit$/i, "");
}

/** Units of `target` destroyed this mission: in the Trophy pile, or still on the Field as Wrecks. */
export function countedSoFar(s: GameState, target: string): number {
  let n = s.piles.trophy.filter((t) => s.tiles[t]?.unitId === target).length;
  for (const stack of Object.values(s.field)) for (const t of stack) if (s.tiles[t]?.unitId === target && s.tiles[t]?.tokens.wreck) n++;
  return n;
}

/** An Eliminate mission that needs only one more kill. */
export function oneKillShort(data: GameData, s: GameState): boolean {
  const o = objectiveOf(data, s);
  return o?.type === "eliminate" && countedSoFar(s, o.target) === o.count - 1;
}

/** One Power Node or one Cleared sector short of a Salvage milestone (`salvageMarkOf`). */
export function oneMarkShort(data: GameData, s: GameState): boolean {
  if (objectiveOf(data, s)?.type !== "salvage") return false;
  const n = nodesIn(s);
  return n === SALVAGE_NODES - 1 || (n >= SALVAGE_NODES && clearedIn(s).length === SALVAGE_CLEARED - 1);
}

/** The index (in `events`) of the destroyed event that reaches the Eliminate objective's number; -1 if none. */
export function decidingKill(data: GameData, before: GameState | undefined, events: readonly GameEvent[]): number {
  if (!before) return -1;
  const o = objectiveOf(data, before);
  if (!o || o.type !== "eliminate") return -1;
  let n = countedSoFar(before, o.target);
  if (n >= o.count) return -1;
  for (let i = 0; i < events.length; i++) {
    const e = events[i]!;
    if (e.kind !== "destroyed" || e.unitId !== o.target) continue;
    if (++n === o.count) return i;
  }
  return -1;
}


/** Power Nodes in the Trophy pile (8.2). */
const nodesIn = (s: GameState) => s.piles.trophy.filter((t) => s.tiles[t]?.unitId === "F_01").length;
const clearedIn = (s: GameState) => sectorKeys(s).filter((k) => sectorState(s, k) === "cleared");

/** A Salvage milestone of one answer (designer 2026-11-22): which piece, on which sector. */
export interface SalvageMark {
  piece: Piece;
  /** "nodes": the fifth Power Node reached the Trophy pile; "cleared": the third Cleared sector, 5 Power Nodes already taken. */
  kind: "nodes" | "cleared";
  /** The sector the fifth Power Node left, or the sector just cleared. */
  sector: string;
  /** Sector Lock: the other Cleared sectors. */
  others: string[];
  /** The Power Node's tile (Grid Online). */
  tile?: TileId | undefined;
}

/**
 * The Salvage milestone from `before` to `after`, if any. The fifth Power Node first (whether or not three
 * sectors are Cleared yet); else the third Cleared sector, once five Power Nodes are in the Trophy pile. Both
 * in one answer: Grid Online only.
 */
export function salvageMarkOf(data: GameData, before: GameState | undefined, after: GameState, seed: number, force?: string): SalvageMark | undefined {
  if (!before || before.mission !== after.mission) return undefined;
  if (objectiveOf(data, before)?.type !== "salvage") return undefined;
  const n0 = nodesIn(before);
  const n1 = nodesIn(after);
  if (n0 < SALVAGE_NODES && n1 >= SALVAGE_NODES) {
    const had = new Set(before.piles.trophy);
    const fresh = after.piles.trophy.filter((t) => !had.has(t) && after.tiles[t]?.unitId === "F_01");
    const tile = fresh[SALVAGE_NODES - n0 - 1] ?? fresh.at(-1);
    const sector = tile !== undefined ? sectorOf(before, tile) : undefined;
    const piece = pickPiece(SALVAGE_PIECES, "Power Nodes", seed, before.mission, "kill", force);
    if (sector && piece) return { piece, kind: "nodes", sector, others: [], tile };
    return undefined;
  }
  const c0 = clearedIn(before);
  const c1 = clearedIn(after);
  if (n1 >= SALVAGE_NODES && c0.length < SALVAGE_CLEARED && c1.length >= SALVAGE_CLEARED) {
    const was = new Set(c0);
    const sector = c1.find((k) => !was.has(k));
    const piece = pickPiece(SALVAGE_PIECES, "Cleared", seed, before.mission, "kill", force);
    if (sector && piece) return { piece, kind: "cleared", sector, others: c1.filter((k) => k !== sector).slice(0, SALVAGE_CLEARED - 1), tile: undefined };
  }
  return undefined;
}

export interface KillInfo {
  /** The deciding event's index in the answer's events. */
  index: number;
  piece: Piece;
  /** "Alpha". */
  name: string;
  /** The objective's number (6): the count goes from count − 1 to count. */
  count: number;
}

/** The kill piece of these events, if they hold the deciding kill and a piece exists for its Omega type (`force`: that piece, the previews). */
export function killOf(data: GameData, before: GameState | undefined, events: readonly GameEvent[], seed: number, force?: string): KillInfo | undefined {
  const index = decidingKill(data, before, events);
  if (index < 0 || !before) return undefined;
  const o = objectiveOf(data, before);
  if (!o || o.type !== "eliminate") return undefined;
  const name = omegaName(data, o.target);
  const piece = pickPiece(KILL_PIECES, name, seed, before.mission, "kill", force);
  return piece ? { index, piece, name, count: o.count } : undefined;
}

/** One badge in the win's row: a unit's glyph (filled: destroyed or taken), or a Cleared sector. */
export interface WinBadge {
  unit?: string | undefined;
  cleared?: boolean | undefined;
  filled: boolean;
}

export interface WinShow {
  piece: Piece;
  /** The objective's kind (8.2). */
  kind: "eliminate" | "salvage";
  /** The line under MISSION COMPLETE: "Alpha eliminated · 6 / 6", "Power Nodes 5 / 5 · Cleared 3 / 3". */
  sub: string;
  /** The Debrief card's first line (Sector Flip): "Omega targets cleared", "Salvage secured". */
  kicker: string;
  /** The row of badges: one per unit of the objective (a Salvage mission: the Power Nodes, then the Cleared sectors). */
  badges: WinBadge[];
  /** The board when the mission was won (8.2), before Mission End's steps. */
  state: GameState;
  /** The board before the winning answer (its Trophies fly to the Mission bar first). */
  before: GameState;
  /** The objective's unit ("O_01"; a Salvage mission: the Power Node, F_01). */
  target: string;
  /** "Alpha" ("Salvage"). */
  name: string;
  count: number;
  /** How many of them are in the Trophy pile (the count, except after the Developer tool). */
  have: number;
  /** The sector the deciding Omega unit left (the wave starts there); none: the middle of the Field. */
  from?: string | undefined;
  /** Won by the Developer tool. */
  dev: boolean;
  /** The same answer also made the deciding kill: the kill plays first, then this. */
  joined: boolean;
  /** That kill's piece (its pull-out is when the Trophy flies). */
  kill?: string | undefined;
  /** The objective's Trophies that came in with this answer (they fly in before the piece). */
  fresh: number;
  /** Any Trophies at all came in with this answer (Power Nodes too). */
  flights: boolean;
}

/** The board at the moment the mission was won: the answers played again, stopping at Mission End. */
export function wonStateOf(data: GameData, prev: Game, answers: readonly Answer[]): GameState | undefined {
  if (prev.view.status !== "question") return undefined;
  let v: SessionView = { ...prev.view, session: { ...prev.view.session, stopAt: ["missionEnd"] } };
  try {
    for (const a of answers) {
      const r = answerSession(data, v, a);
      if (r.status === "stopped") return r.phase === "missionEnd" ? r.state : undefined;
      if (r.status !== "question") return undefined;
      v = r;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/** The win piece for a board won from `before` (the Developer tool, or the objective). `forceKill`: the kill piece played with it (the previews); `forceWin`: the win piece. */
export function winShowOf(data: GameData, before: GameState, won: GameState, seed: number, forceKill?: string, forceWin?: string): WinShow | undefined {
  const o = objectiveOf(data, before);
  if (!o) return undefined;
  const salvage = o.type === "salvage";
  const target = salvage ? "F_01" : o.target;
  const count = salvage ? SALVAGE_NODES : o.count;
  const name = salvage ? "Salvage" : omegaName(data, target);
  const piece = pickPiece(WIN_PIECES, name, seed, before.mission, "win", forceWin);
  if (!piece) return undefined;
  const ev = newEvents(before.events, won.events);
  const dev = ev.some((e) => e.kind === "won" && e.dev === true);
  const mine = won.piles.trophy.filter((t) => won.tiles[t]?.unitId === target);
  const had = new Set(before.piles.trophy);
  const freshAll = won.piles.trophy.filter((t) => !had.has(t));
  // Where the wave starts. Eliminate: where the deciding unit (the objective's number-th of its type in the
  // Trophy pile) was destroyed. Salvage: where the last Power Node of this answer was taken from.
  const decider: TileId | undefined = dev ? undefined : salvage ? freshAll.filter((t) => won.tiles[t]?.unitId === target).at(-1) : mine[o.count - 1];
  let from: string | undefined;
  if (decider !== undefined) {
    const all = won.events ?? [];
    for (let j = all.length - 1; j >= 0; j--) {
      const e = all[j]! as GameEvent & { tile?: TileId; sector?: string };
      if (e.tile === decider && typeof e.sector === "string" && (salvage || e.kind === "destroyed")) {
        from = e.sector;
        break;
      }
    }
  }
  const joined = !salvage && decidingKill(data, before, ev) >= 0;
  const have = Math.min(count, mine.length);
  const badges: WinBadge[] = Array.from({ length: count }, (_, i) => ({ unit: target, filled: i < have }));
  let sub = `${name} eliminated · ${have} / ${count}`;
  if (salvage) {
    const cleared = Math.min(SALVAGE_CLEARED, sectorKeys(won).filter((k) => sectorState(won, k) === "cleared").length);
    for (let i = 0; i < SALVAGE_CLEARED; i++) badges.push({ cleared: true, filled: i < cleared });
    sub = `Power Nodes ${have} / ${count} · Cleared ${cleared} / ${SALVAGE_CLEARED}`;
  }
  return {
    piece,
    kind: salvage ? "salvage" : "eliminate",
    sub,
    kicker: salvage ? "Salvage secured" : "Omega targets cleared",
    badges,
    state: won,
    before,
    target,
    name,
    count,
    have,
    from,
    dev,
    joined,
    kill: joined ? killOf(data, before, ev, seed, forceKill)?.piece.id : salvage && !dev ? salvageMarkOf(data, before, won, seed, forceKill)?.piece.id : undefined,
    fresh: freshAll.filter((t) => won.tiles[t]?.unitId === target).length,
    flights: freshAll.length > 0,
  };
}

/** The win of the answer(s) that turned `prev` into `next`, if they won the mission and a piece exists for it. */
export function winOf(data: GameData, prev: Game, next: Game): WinShow | undefined {
  if (next.answers.length <= prev.answers.length || next.start !== prev.start) return undefined;
  const ev = newEvents(prev.view.state.events, next.view.state.events);
  if (!ev.some((e) => e.kind === "won")) return undefined;
  const before = prev.view.state;
  if (!objectiveOf(data, before)) return undefined;
  const won = wonStateOf(data, prev, next.answers.slice(prev.answers.length)) ?? (next.view.state.phase === "missionEnd" ? next.view.state : undefined);
  if (!won) return undefined;
  return winShowOf(data, before, won, next.start.seed);
}
