/**
 * One gameplay effect as a step of the Field's player (anim.ts). The game waits only for the first
 * `s` seconds; what is left of it (smoke, embers, light dying down) goes on for `tail` seconds more on
 * its own while the next thing already happens, so a long game never drags.
 */

import type { NodeLook, Step } from "../anim.js";
import type { BattleEnv } from "./fx.js";
import { giveUpBattle } from "./stage.js";

export type LookOf = (k: string) => NodeLook;
/** `look`: only while the game waits; the sectors are the next step's afterwards. */
export type Draw = (t: number, look: LookOf | undefined) => void;

/** The unit an effect is about: its own tile on the board, or a stand-in when it has already left it. */
export interface Actor {
  /** Moves its tile from its place (px), makes it bigger. */
  move(look: LookOf, dx: number, dy: number, scale?: number): void;
  /** Its tile is not drawn: the effect draws it as a plate. */
  hide(look: LookOf): void;
  /** Its tile is on the board now (not a stand-in). */
  here: boolean;
}

export interface SceneOpts {
  hides?: string[];
  start?: () => void;
  end?: () => void;
  sound?: () => void;
}

export function scene(env: BattleEnv, s: number, tail: number, draw: Draw, o: SceneOpts = {}): Step {
  let whole = false;
  let over = false;
  const safe: Draw = (t, look) => {
    try {
      draw(t, look);
    } catch (e) {
      giveUpBattle(e);
    }
  };
  return {
    ms: s * 1000,
    ...(o.hides ? { hides: o.hides } : {}),
    ...(o.sound ? { sound: o.sound } : {}),
    start: () => {
      o.sound?.();
      o.start?.();
    },
    frame: (p, look) => {
      if (over) return;
      if (p >= 1) whole = true;
      else safe(p * s, look);
    },
    end: () => {
      if (over) return;
      over = true;
      o.end?.();
      // Tapped away: nothing lingers.
      if (whole && tail > 0) env.st.loose(tail, (t) => safe(s + t, undefined));
    },
  };
}

/** A few words or a number over the effects ("−3", "Barrier"), in page px. */
export interface Tag {
  put(x: number, y: number, scale: number, alpha: number): void;
  drop(): void;
}
export function tag(text: string, look: string, px: number): Tag {
  const el = document.createElement("div");
  el.className = `battle-tag ${look}`;
  el.textContent = text;
  el.style.fontSize = `${px}px`;
  el.style.opacity = "0";
  document.body.append(el);
  return {
    put(x, y, scale, alpha) {
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`;
      el.style.opacity = String(Math.max(0, Math.min(1, alpha)));
    },
    drop: () => el.remove(),
  };
}
