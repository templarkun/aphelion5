/**
 * The game's own pictures of the tiles an answer touches, for the effects' plates: as they lay before it
 * (taken just before the board is drawn anew) and as they are now (taken when an effect first asks).
 * Kept until the next answer; never more than a few dozen.
 */

import type { Container } from "pixi.js";
import type { GameEvent } from "../../engine/events.js";
import { sectorState } from "../../engine/field.js";
import type { GameState } from "../../engine/state.js";
import { type Pic, battleNow } from "./stage.js";

export type Photograph = (target: string | Container) => { canvas: HTMLCanvasElement; half: number } | undefined;

/** The sectors whose tile an effect may show as it was. */
export function touched(events: readonly GameEvent[]): string[] {
  const out = new Set<string>();
  for (const e of events) {
    if (e.kind === "revealed" || e.kind === "uncovered" || e.kind === "buried" || (e.kind === "destroyed" && !e.wreck) || (e.kind === "activated" && e.how === "drain")) out.add(e.sector);
    else if (e.kind === "moved") out.add(e.from).add(e.to);
    else if (e.kind === "attack") out.add(e.from);
    else if (e.kind === "swapped") out.add(e.from).add(e.to);
  }
  return [...out].slice(0, 24);
}

export class TilePictures {
  private old = new Map<string, Pic>();
  private shots = new Map<string, NonNullable<ReturnType<Photograph>>>();
  private fresh = new Map<string, Pic | undefined>();
  private units = new Map<string, Pic | undefined>();
  /** Units about to be buried, without their tokens (by tile). */
  private bares = new Map<string, Pic>();
  /** Given back once nothing shows them any more. */
  private spent: Pic[] = [];

  private make(shot: { canvas: HTMLCanvasElement; half: number } | undefined): Pic | undefined {
    const b = battleNow();
    return shot && b ? b.picture(shot.canvas, shot.half) : undefined;
  }

  /** A new answer. `busy`: the last one's effects still play and need theirs. */
  before(events: readonly GameEvent[], take: Photograph, busy: boolean, bare?: (sector: string, tile: string) => ReturnType<Photograph>): void {
    if (!events.length) return;
    const b = battleNow();
    const gone = [...this.old.values(), ...this.fresh.values(), ...this.units.values(), ...this.bares.values()].filter((p): p is Pic => p !== undefined);
    if (!busy && !b?.busy) {
      for (const p of [...this.spent, ...gone]) b?.drop(p);
      this.spent = [];
    } else {
      this.spent.push(...gone);
      while (this.spent.length > 60) b?.drop(this.spent.shift()!);
    }
    this.old.clear();
    this.fresh.clear();
    this.units.clear();
    this.bares.clear();
    this.shots.clear();
    for (const k of touched(events)) {
      const shot = take(k);
      const p = this.make(shot);
      if (shot && p) {
        this.old.set(k, p);
        this.shots.set(k, shot);
      }
    }
    for (const e of events) {
      const p = e.kind === "buried" && e.tokens ? this.make(bare?.(e.sector, e.tile)) : undefined;
      if (p && e.kind === "buried") this.bares.set(e.tile, p);
    }
  }
  /** The same picture as a plain one, for a stand-in on the Field. */
  shot(k: string): ReturnType<Photograph> {
    return this.shots.get(k);
  }
  without(tile: string): Pic | undefined {
    return this.bares.get(tile);
  }
  was(k: string): Pic | undefined {
    return this.old.get(k);
  }
  now(k: string, take: Photograph): Pic | undefined {
    if (!this.fresh.has(k)) this.fresh.set(k, this.make(take(k)));
    return this.fresh.get(k);
  }
  unit(id: string, take: () => ReturnType<Photograph>): Pic | undefined {
    if (!this.units.has(id)) this.units.set(id, this.make(take()));
    return this.units.get(id);
  }
  /** Any Dark tile, where the one that turned over is not known any more. */
  dark(state: GameState | undefined, keys: string[], take: Photograph): Pic | undefined {
    const k = state && keys.find((x) => state.field[x] && sectorState(state, x) === "dark");
    return k ? this.now(k, take) : undefined;
  }
  clear(): void {
    const b = battleNow();
    for (const p of [...this.spent, ...this.old.values(), ...this.fresh.values(), ...this.units.values(), ...this.bares.values()]) if (p) b?.drop(p);
    this.spent = [];
    this.old.clear();
    this.shots.clear();
    this.fresh.clear();
    this.units.clear();
    this.bares.clear();
  }
}
