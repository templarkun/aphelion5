/**
 * A high-detail kill as a Field step (anim.ts): it takes a picture of the board, builds the film, lays
 * the stage over the whole page and leads back to the Field's own view. Where it cannot be drawn (no
 * fast graphics, the lighter films chosen, a failure, far too slow) the first version of the same kill
 * plays instead (kills.ts). Reduced motion and Instant keep the first version's still picture.
 */

import type { Step } from "../../anim.js";
import { readPref } from "../../briefing/prefs.js";
import { playKillConfirmed } from "../../briefing/soundHooks.js";
import { filmFrame, filmNow } from "../../film/FilmFps.js";
import type { KillEnv, KillTarget } from "../closeup.js";
import { cameraPath, FilmSet, firstLook, shakeOf, smooth, type Film, type Shot } from "./film.js";
import { giveUp, killStage, type KillStage, type Model } from "./stage.js";

/** Seconds: holds a kill at this moment (the gallery's pictures, the browser check). */
export const HOLD = "aphelion5.killAt";
/** How long a kill may wait for the stage to get ready, ms. */
const WAIT = 2500;

/** The kill playing now: when its camera goes home, in seconds (the win waits for it). */
export let backAt: number | undefined;

/** Gets the stage ready ahead of time, a step at a time, while nothing else is going on. */
export function warmKills(): () => void {
  let off = false;
  const go = () => {
    if (off) return;
    try {
      const st = killStage();
      if (!st || st.warm(false)) return;
    } catch (e) {
      return giveUp(e);
    }
    setTimeout(go, 60);
  };
  setTimeout(go, 200);
  return () => (off = true);
}

function label(film: Film, k: KillTarget): { el: HTMLElement; count: HTMLElement } {
  const el = document.createElement("div");
  el.className = `cb-kill-label k-${(film.omega ?? "salvage").toLowerCase()}`;
  el.dataset.killLabel = film.id;
  const t = document.createElement("span");
  t.className = "cb-kl-title";
  t.textContent = film.title;
  const count = document.createElement("span");
  count.className = "cb-kl-count";
  count.textContent = `${k.count - 1} / ${k.count}`;
  el.append(t, count);
  return { el, count };
}

export function hdKillStep(env: KillEnv, k: KillTarget, film: Film, first: () => Step): Step {
  const T = film.times;
  let old: Step | undefined;
  let stage: KillStage | undefined;
  let model: Model | undefined;
  let set: FilmSet;
  let paint: (s: Shot) => void;
  let path: ReturnType<typeof cameraPath>;
  let geo: { w: number; h: number };
  let tag: ReturnType<typeof label> | undefined;
  let lastT = -1;
  let asked = 0;
  const still = first().still;

  const clean = () => {
    backAt = undefined;
    filmNow.note = "";
    tag?.el.remove();
    tag = undefined;
    if (stage && model) {
      if (!stage.lost) stage.drop(model);
      stage.over();
    }
    model = undefined;
    env.board3d?.hide(false);
  };
  const fallBack = (why?: unknown) => {
    if (why !== undefined) {
      clean();
      giveUp(why);
    }
    stage = undefined;
    old = first();
    step.ms = old.ms;
    old.start?.();
  };

  const step: Step = {
    ms: T.total * 1000,
    hides: k.onBoard ? [] : [k.sector],
    twoTap: true,
    ready() {
      try {
        const st = env.board3d && killStage();
        if (!st) return true;
        asked ||= performance.now();
        return st.warm(false) || (performance.now() - asked > WAIT && readPref("aphelion5.softgl") !== "1");
      } catch (e) {
        giveUp(e);
        return true;
      }
    },
    start() {
      stage = env.board3d && killStage();
      const pic = stage && env.board3d!.take(k);
      if (!stage || !pic) return fallBack();
      try {
        if (!stage.warm(false)) return fallBack();
        const { w, h } = (geo = { w: window.innerWidth, h: window.innerHeight });
        set = new FilmSet(
          film.omega,
          pic.centres.map(([key, x, y]) => ({ key, x: (x - pic.cx) / pic.size, z: (y - pic.cy) / pic.size })),
          1,
          film.slices,
        );
        set.others = set.tiles.filter((x) => k.others?.includes(x.key));
        paint = film.make(set);
        model = stage.model(set.b);
        stage.pictures(pic.board, pic.before);
        const focal = 1.18 * Math.min(h, w * 1.3);
        path = cameraPath(typeof film.cam === "function" ? film.cam(set) : film.cam, { far: focal / pic.size, focal, cx: pic.left + pic.cx, cy: pic.top + pic.cy }, T, w, h);
        stage.start();
        stage.canvas.style.opacity = "0";
        document.body.append(stage.canvas);
        tag = label(film, k);
        document.body.append(tag.el);
        backAt = T.back[0];
        lastT = -1;
        env.onPlay?.(true);
      } catch (e) {
        fallBack(e);
      }
    },
    frame(p, look) {
      if (old) return old.frame(p, look);
      if (!stage || !model) return;
      const held = Number(readPref(HOLD)) || 0;
      const t = held > 0 ? held : p * T.total;
      try {
        const crossed = (at: number) => lastT < at && t >= at;
        film.sounds(crossed);
        if (crossed(T.count)) playKillConfirmed();
        lastT = t;
        const L = firstLook();
        L.real = smooth(0.02, 0.5, t) * (1 - smooth(T.back[1] - 0.45, T.back[1] - 0.06, t));
        const quake = shakeOf(t, []);
        const shot: Shot = { t, st: stage, set, look: L, eye: [0, 0, 0], q: stage.quality, T, quake };
        const still0 = path(t, quake);
        shot.eye = still0.pos;
        stage.clear(still0.pos);
        paint(shot);
        const cam = shot.quake === quake ? still0 : path(t, { x: shot.quake.x * L.real, y: shot.quake.y * L.real });
        stage.ribbons.eye = cam.pos;
        // Towards both ends the film's own light gives way to the game's.
        L.vig *= L.real;
        stage.render(model, cam, geo.w, geo.h, t, L, { id: set.own.id, k: t < T.strike ? 1 : 0 });
        const on = Math.min(1, t / 0.12) * (1 - smooth(T.back[1] - 0.16, T.back[1], t));
        stage.canvas.style.opacity = on.toFixed(3);
        env.board3d?.hide(on >= 1);
        const c = tag!;
        const shown = t >= T.label && t < T.back[0] + 0.25;
        c.el.classList.toggle("on", shown);
        const text = `${t >= T.count ? k.count : k.count - 1} / ${k.count}`;
        if (c.count.textContent !== text) {
          c.count.textContent = text;
          c.el.classList.add("done");
        }
        if (held > 0) stage.canvas.dataset.held = String(held);
        else delete stage.canvas.dataset.held;
        filmNow.note = `${film.title} · ${stage.canvas.width} × ${stage.canvas.height}`;
        filmFrame(stage.canvas.width, stage.canvas.height);
      } catch (e) {
        fallBack(e);
      }
    },
    end() {
      if (old) return old.end();
      if (env.ghost && !env.ghost.destroyed) env.ghost.destroy({ children: true });
      if (stage) env.onPlay?.(false);
      clean();
      stage = undefined;
    },
  };
  if (still) step.still = still;
  return step;
}
