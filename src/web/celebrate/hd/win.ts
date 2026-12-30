/**
 * The high-detail wins (designer 2026-12-25: "start with upgrading 12 mission wins animations"): the
 * mission is won, and the whole Field, a real board of thick tiles in space (stage.ts), is what the
 * film is about. MissionWin.tsx plays them: it waits for the Field and the Trophies, starts one here
 * (`startWin`), and shows its own standard banner over it. A win begins exactly on the Field's own view
 * (as a kill does) and ends on its last great view: the stage then fades away over whatever comes next
 * (the Upgrade sheet). Where it cannot be drawn, `startWin` gives nothing and the first version plays.
 */

import { readPref } from "../../briefing/prefs.js";
import { filmFrame, filmNow } from "../../film/FilmFps.js";
import { type BoardShot, field3d } from "../closeup.js";
import { cameraPath, clamp, FilmSet, firstLook, GOLD, leave, mix3, smooth, type CamKey, type Shot, type Tile, type V3 } from "./film.js";
import { HOLD } from "./play.js";
import { MAT, moved, prism, bevel } from "./solid.js";
import { giveUp, killStage, type KillStage, type Model } from "./stage.js";

export interface WinFilm {
  id: string;
  /** Seconds: its length; the banner slams in; the Mission bar turns gold (its great moment). */
  total: number;
  slam: number;
  gold: number;
  /** When its acts 2, 3 and 4 begin (the browser check reads them). */
  acts: readonly [number, number, number];
  /** Distances are for a board 5 lengths wide from its middle; a greater one is seen from further away. */
  cam: (set: WinSet) => CamKey[];
  sounds: (crossed: (at: number) => boolean, set: WinSet) => void;
  make: (set: WinSet) => (s: Shot) => void;
}

/** The board of a win: its middle at 0; `reach`: how far it reaches; `from`: the sector the last unit left. */
export class WinSet extends FilmSet {
  reach: number;
  from: Tile;
  /** Its size against a board of 5. */
  k: number;
  constructor(shot: { centres: BoardShot["centres"]; size: number; cx: number; cy: number }, from: string | undefined) {
    super(undefined, shot.centres.map(([key, x, y]) => ({ key, x: (x - shot.cx) / shot.size, z: (y - shot.cy) / shot.size })));
    this.reach = Math.max(2, ...this.tiles.map((t) => t.d + 0.9));
    this.from = this.tiles.find((t) => t.key === from) ?? this.own;
    this.k = this.reach / 5;
    // Under every tile: machined ribs and lamps, seen when it lifts or turns over.
    for (const tl of this.tiles) {
      const go = (s: ReturnType<typeof prism>) => moved(s, (p) => [p[0] + tl.x, p[1], p[2] + tl.z]);
      this.b.onto(tl.id, go(prism(6, 0.17, 0.2, -0.475, -0.46, MAT.lamp, Math.PI / 6)));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const out = (s: ReturnType<typeof prism>, r: number) => go(moved(s, (p) => [Math.cos(a) * (p[0] + r) - Math.sin(a) * p[2], p[1], Math.sin(a) * (p[0] + r) + Math.cos(a) * p[2]]));
        this.b.onto(tl.id, out(bevel(prism(4, 0.09, 0.11, -0.4, -0.3, MAT.metal, Math.PI / 4), 0.01), 0.6));
        this.b.onto(tl.id, out(moved(prism(4, 0.035, 0.035, -0.19, -0.172, MAT.lamp, Math.PI / 4), (p) => [p[0], p[1], p[2] * 7]), 0.72));
      }
    }
  }
  /** The tiles with how far each is from `from`, nearest first. */
  byDistance(from: { x: number; z: number } = this.from): { tl: Tile; d: number }[] {
    return this.tiles.map((tl) => ({ tl, d: Math.hypot(tl.x - from.x, tl.z - from.z) })).sort((a, b) => a.d - b.d);
  }
  /** Tiles that touch. */
  pairs(): [Tile, Tile][] {
    const out: [Tile, Tile][] = [];
    this.tiles.forEach((a, i) => this.tiles.slice(i + 1).forEach((b) => Math.hypot(a.x - b.x, a.z - b.z) < 1.85 && out.push([a, b])));
    return out;
  }
}

export interface WinPlayer {
  film: WinFilm;
  frame(t: number): void;
  /** Lets the picture fade away over `ms` (it stays over whatever opens under it). */
  end(ms: number): void;
}

let fading: (() => void) | undefined;

/** Whether the stage is ready (getting there a step at a time), or `undefined`: it never will be. */
export function winStageReady(): boolean | undefined {
  try {
    const st = field3d.current && killStage();
    return st ? st.warm(false) : undefined;
  } catch (e) {
    giveUp(e);
    return undefined;
  }
}

/** Starts a win; nothing where it cannot be drawn. Throws nothing. */
export function startWin(film: WinFilm, from: string | undefined): WinPlayer | undefined {
  fading?.();
  let stage: KillStage | undefined;
  let model: Model | undefined;
  const field = field3d.current;
  const clean = () => {
    if (stage) {
      if (model && !stage.lost) stage.drop(model);
      stage.over();
      stage.canvas.style.transition = "";
    }
    model = undefined;
    stage = undefined;
    filmNow.note = "";
  };
  try {
    stage = killStage();
    const pic = stage && field?.take();
    if (!stage || !pic || !stage.warm(false)) return undefined;
    const [w, h] = [window.innerWidth, window.innerHeight];
    const set = new WinSet(pic, from);
    const paint = film.make(set);
    model = stage.model(set.b);
    stage.pictures(pic.board, pic.before);
    const focal = 1.18 * Math.min(h, w * 1.3);
    const path = cameraPath(film.cam(set).map((c) => ({ ...c, far: c.far * set.k, look: [c.look[0] * set.k, c.look[1], c.look[2] * set.k] })), { far: focal / pic.size, focal, cx: pic.left + pic.cx, cy: pic.top + pic.cy }, {}, w, h);
    stage.start();
    stage.canvas.style.transition = "";
    stage.canvas.style.opacity = "0";
    document.body.append(stage.canvas);
    let lastT = -1;
    const player: WinPlayer = {
      film,
      frame(t) {
        if (!stage || !model) return;
        const crossed = (at: number) => lastT < at && t >= at;
        film.sounds(crossed, set);
        lastT = t;
        const L = firstLook();
        L.real = smooth(0.02, 0.5, t);
        L.cover = set.reach + 1.6;
        const none = { x: 0, y: 0, k: 0 };
        const first = path(t, none);
        const shot: Shot = { t, st: stage, set, look: L, eye: first.pos, q: stage.quality, T: { total: film.total, strike: 0, label: 99, count: 99, back: [99, 100] }, quake: none };
        stage.clear(first.pos);
        paint(shot);
        const cam = shot.quake === none ? first : path(t, { x: shot.quake.x * L.real, y: shot.quake.y * L.real });
        stage.ribbons.eye = cam.pos;
        L.vig *= L.real;
        stage.render(model, cam, w, h, t, L, { id: -1, k: 0 });
        const on = clamp(t / 0.12);
        stage.canvas.style.opacity = on.toFixed(3);
        field?.hide(on >= 1);
        const held = Number(readPref(HOLD)) || 0;
        if (held > 0) stage.canvas.dataset.held = String(held);
        else delete stage.canvas.dataset.held;
        filmNow.note = `${film.id} · ${stage.canvas.width} × ${stage.canvas.height}`;
        filmFrame(stage.canvas.width, stage.canvas.height);
      },
      end(ms) {
        if (!stage) return;
        field?.hide(false);
        const c = stage.canvas;
        // The last picture stays as it is while it fades.
        c.style.transition = `opacity ${ms}ms ease-out`;
        c.style.opacity = "0";
        const timer = setTimeout(() => fading?.(), ms + 60);
        fading = () => {
          clearTimeout(timer);
          fading = undefined;
          clean();
        };
      },
    };
    return {
      ...player,
      frame(t) {
        try {
          player.frame(t);
        } catch (e) {
          field?.hide(false);
          clean();
          giveUp(e);
          throw e;
        }
      },
    };
  } catch (e) {
    field?.hide(false);
    clean();
    giveUp(e);
    return undefined;
  }
}

/** The end of every win: the sectors' edges turn gold from `from` outwards, `at` when, `speed` lengths a second. */
export const gilded = (t: number, at: number, d: number, speed = 9): { edge: number; gold: number } => {
  const u = t - at - d / speed;
  return { edge: u <= 0 ? 0 : 0.75 + 1.7 * Math.exp(-u * 3), gold: smooth(-0.05, 0.25, u) };
};
export const goldTo = (c: V3, u: number): V3 => mix3(c, GOLD, clamp(u));
export { leave };
