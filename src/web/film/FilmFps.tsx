/**
 * Frames per second over the intros and outros (designer 2026-12-24, developers only: System options >
 * Developer mode > "Show FPS during intros and outros"). Every film tells `filmFrame` about each
 * picture it shows; the counter says how many a second, which film it is, how finely it is drawn, and
 * when the film stops, its average and its slowest half second (that stays up for a few seconds).
 */

import { useEffect, useState } from "react";
import { filmFps } from "./films.js";

/** What is on the screen now. A film with two versions or several levels fills in `note`. */
export const filmNow = { note: "" };

let times: number[] = [];
let begun = 0;
let shown = 0;
let worst = Infinity;
/** What the film said last: it has let go of `filmNow` by the time its average is shown. */
let said = "";
let points: [number, number] = [0, 0];
/** One picture of a film was drawn, `w` x `h` points (the page's canvas; a film may say more in `filmNow`). */
export function filmFrame(w: number, h: number): void {
  const now = performance.now();
  if (now - (times[times.length - 1] ?? -1e9) > 1500) {
    times = [];
    begun = now;
    shown = 0;
    worst = Infinity;
  } else shown++;
  times.push(now);
  points = [w, h];
}

export function FilmFps() {
  const [text, setText] = useState<{ fps: number; rest: string } | undefined>();
  useEffect(() => {
    const id = setInterval(() => {
      const last = times[times.length - 1];
      const now = performance.now();
      if (last === undefined || !filmFps() || now - last > 6000) return setText(undefined);
      const mean = (last - begun) / 1000 > 0.4 ? Math.round((shown * 1000) / (last - begun)) : 0;
      if (now - last > 700) return setText({ fps: mean, rest: `average · slowest ${Number.isFinite(worst) ? worst : mean}${said ? ` · ${said}` : ""}` });
      said = filmNow.note;
      const from = now - 500;
      const recent = times.filter((t) => t > from);
      times = recent.length ? recent : [last];
      const fps = recent.length > 1 ? Math.round(((recent.length - 1) * 1000) / (recent[recent.length - 1]! - recent[0]!)) : 0;
      if (fps && now - begun > 1000) worst = Math.min(worst, fps);
      setText({ fps, rest: filmNow.note || `${points[0]} × ${points[1]}` });
    }, 500);
    return () => clearInterval(id);
  }, []);
  if (!text) return null;
  return (
    <div className={`fps film-fps ${text.fps >= 50 ? "good" : text.fps >= 30 ? "ok" : "bad"}`} aria-label="Frames per second" data-film-fps={text.fps}>
      {text.fps} FPS · {text.rest}
    </div>
  );
}
