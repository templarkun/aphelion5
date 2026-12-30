/**
 * Plays the 3D mission intro (film.ts) over the Field: gets the kills' stage ready behind the closed
 * logo gate, photographs the board as the game shows it, and ends exactly on the Field's own view. Where
 * that cannot be done, MissionIntro.tsx plays the first version. Looks only; no game data.
 */

import { field3d } from "../../celebrate/closeup.js";
import { cameraPath, firstLook, shakeOf, smooth, type Shot } from "../../celebrate/hd/film.js";
import { giveUp, killStage, type KillStage, type Model } from "../../celebrate/hd/stage.js";
import { WinSet } from "../../celebrate/hd/win.js";
import { filmFrame, filmNow } from "../../film/FilmFps.js";
import { readPref, writePref } from "../prefs.js";
import { type Arrival, ARRIVALS, DEPLOY, deployFilm, mirrored } from "./film.js";
import { flagshipOf } from "./ships.js";

/** Seconds: holds the film at this moment (the gallery's pictures, the browser check). */
export const HOLD = "aphelion5.deployAt";
/** Which arrival played last, so that the next mission shows another; "headOn", "broadside-" ... plays that one (`PICK`). */
const LAST = "aphelion5.arrival";
const PICK = "aphelion5.arrivalPick";
/** The camera's own path starts on the Field; the film joins it long after. */
const T0 = 100;

/** One of the arrivals, never the one before it; from either side. */
export function pickArrival(last: string | null, R: () => number = Math.random): { name: string; arrival: Arrival } {
  const pool = ARRIVALS.filter((a) => a.id !== last?.replace(/-$/, ""));
  const a = pool[Math.floor(R() * pool.length)]!;
  return R() < 0.5 ? { name: a.id, arrival: a } : { name: `${a.id}-`, arrival: mirrored(a) };
}
const named = (n: string): { name: string; arrival: Arrival } | undefined => {
  const a = ARRIVALS.find((x) => x.id === n.replace(/-$/, ""));
  return a && { name: n, arrival: n.endsWith("-") ? mirrored(a) : a };
};

export interface DeployPlayer {
  arrival: string;
  /** Draws film second `t` (before 0: the doors are still parting). Throws when it cannot. */
  frame(t: number): void;
  end(): void;
}

/** Starts it in `host`; nothing where it cannot be drawn (yet). */
export function startDeploy(host: HTMLElement, company: string): DeployPlayer | undefined {
  let stage: KillStage | undefined;
  let model: Model | undefined;
  const field = field3d.current;
  const end = (): void => {
    field?.hide(false);
    filmNow.note = "";
    if (!stage) return;
    if (model && !stage.lost) stage.drop(model);
    stage.canvas.style.opacity = "";
    stage.over();
    stage.canvas.remove();
    stage = model = undefined;
  };
  try {
    stage = killStage();
    const pic = stage && field?.take();
    if (!stage || !pic || !pic.centres.length || !stage.warm(false)) {
      stage = undefined;
      return undefined;
    }
    const st = stage;
    const picked = named(readPref(PICK) ?? "") ?? pickArrival(readPref(LAST));
    writePref(LAST, picked.name);
    const [w, h] = [window.innerWidth, window.innerHeight];
    const set = new WinSet(pic, undefined);
    const paint = deployFilm(set, flagshipOf(company), picked.arrival);
    const m = (model = st.model(set.b));
    st.pictures(pic.board, pic.before);
    const focal = 1.18 * Math.min(h, w * 1.3);
    const path = cameraPath(picked.arrival.cam.map((c) => ({ ...c, t: T0 + c.t, far: c.far * set.k })), { far: focal / pic.size, focal, cx: pic.left + pic.cx, cy: pic.top + pic.cy }, { back: [T0 + DEPLOY.away, T0 + DEPLOY.home] }, w, h);
    st.start();
    st.canvas.style.transition = "";
    st.canvas.style.opacity = "1";
    host.prepend(st.canvas);
    const none = { x: 0, y: 0, k: 0 };
    return {
      arrival: picked.name,
      frame(t) {
        if (!stage) return;
        const L = firstLook();
        L.real = 1 - smooth(DEPLOY.home - 0.36, DEPLOY.home - 0.03, t);
        L.cover = set.reach + 1.6;
        const first = path(T0 + t, none);
        const shot: Shot = { t, st, set, look: L, eye: first.pos, q: st.quality, T: { total: DEPLOY.total, strike: 0, label: 99, count: 99, back: [99, 100] }, quake: shakeOf(t, []) };
        st.clear(first.pos);
        paint(shot);
        const cam = path(T0 + t, { x: shot.quake.x * L.real, y: shot.quake.y * L.real });
        st.ribbons.eye = cam.pos;
        L.vig *= L.real;
        L.flash *= L.real;
        st.render(m, cam, w, h, t, L, { id: -1, k: 0 });
        // The board lies where the game's own does: the picture gives way to it.
        st.canvas.style.opacity = (1 - smooth(DEPLOY.home - 0.12, DEPLOY.total - 0.02, t)).toFixed(3);
        field?.hide(t < DEPLOY.away);
        filmNow.note = `Mission intro (${picked.name}) · ${st.canvas.width} × ${st.canvas.height}`;
        filmFrame(st.canvas.width, st.canvas.height);
      },
      end,
    };
  } catch (e) {
    end();
    giveUp(e);
    return undefined;
  }
}
