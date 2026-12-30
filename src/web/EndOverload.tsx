/**
 * End the Overload (9.2), designer 2026-11-09 / 2026-11-10: a round, see-through button like a
 * small sun, with the coronal waves effect round it (coronalFx.ts; designer 2026-11-10, swapped
 * with the Field edge's plasma wave). Since 2026-12-26 the graphics card draws every look (endButtonGl.ts),
 * and its end plays on the effects' stage (battle/endBurst.ts); the first versions stand in for both
 * where that cannot be done (endButtonFx.ts, coronalFx.ts, endBurstFx.ts).
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { isStill, noFlying } from "./motion.js";
import { scope } from "./scope.js";
import { CORONAL_REACH, drawCoronalWaves } from "./coronalFx.js";
import { endOverloadAt } from "./exposureFx.js";
import { drawEndButton } from "./endButtonFx.js";
import { playEndBurst } from "./endBurstFx.js";
import { features, onFeatures, type EndButton } from "./features.js";
import { isResting, onResting } from "./idle.js";
import { sfx } from "./sound.js";
import { type ButtonGl, buttonGl } from "./endButtonGl.js";
import { battleNow } from "./battle/stage.js";
import { fxNow } from "./battle/clock.js";
import { END, endSplash } from "./battle/endBurst.js";
import { speedFactor } from "./motion.js";

/** The Field's edges in shares of the button's canvas (nothing spills over the Bays below it). */
function wallsOf(cv: HTMLCanvasElement, field: Element | null | undefined) {
  const f = field?.getBoundingClientRect();
  const c = cv.getBoundingClientRect();
  if (!f || c.width <= 0) return { left: 0, top: 0, right: 1, bottom: 1 };
  return { left: Math.max(0, (f.left - c.left) / c.width), top: Math.max(0, (f.top - c.top) / c.width), right: Math.min(1, (f.right - c.left) / c.width), bottom: Math.min(1, (f.bottom - c.top) / c.width) };
}

/**
 * The button's look, on a canvas big enough to hold all it throws about: drawn by the graphics card
 * (`gl`, its canvas put into `host`), else on `canvas` by the first versions. It stops while the game
 * rests (idle.ts) and starts again on the first touch. `pressed`: when it was, in ms.
 */
function useLook(host: React.RefObject<HTMLSpanElement | null>, canvas: React.RefObject<HTMLCanvasElement | null>, gl: ButtonGl | undefined, look: EndButton, pressed: React.RefObject<number>) {
  useEffect(() => {
    const cv = gl?.canvas ?? canvas.current;
    const box = (gl ? host.current : canvas.current)?.parentElement;
    if (!cv || !box) return;
    if (gl) {
      cv.className = "eo-plasma eo-gl";
      cv.style.width = cv.style.height = `${CORONAL_REACH * 100}%`;
      host.current!.append(cv);
    }
    const ctx = gl ? null : cv.getContext("2d");
    let raf = 0;
    let start = 0;
    let last = 0;
    const draw = (ms: number) => {
      raf = 0;
      const again = () => {
        if (!isStill() && !isResting()) raf = requestAnimationFrame(draw);
      };
      const go = pressed.current ? Math.min(1, (fxNow() - pressed.current) / ((END.go * 1000) / (speedFactor() || 1))) : 0;
      // Calm things: 30 pictures a second are enough.
      if (gl && !go && last && ms - last < 30) return again();
      last = ms;
      start ||= ms;
      const d = box.getBoundingClientRect().width || 100;
      const fade = isStill() ? 1 : Math.min(1, (ms - start) / 900);
      const w = wallsOf(cv, box.parentElement);
      if (gl) gl.draw({ look, d, t: isStill() ? 4 : ms / 1000, fade, go: go ** 1.4, walls: w });
      else if (ctx) {
        const px = Math.round(d * CORONAL_REACH * (window.devicePixelRatio || 1));
        if (cv.width !== px) cv.width = cv.height = px;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = "source-over";
        ctx.clearRect(0, 0, px, px);
        const walls = { left: w.left * px, top: w.top * px, right: w.right * px, bottom: w.bottom * px };
        const R = px / CORONAL_REACH / 2;
        if (look === "sun") drawCoronalWaves(ctx, px / 2, R, ms / 1000, fade, walls);
        else drawEndButton(ctx, look, px / 2, R, isStill() ? 0 : ms / 1000, fade, walls);
      }
      again();
    };
    raf = requestAnimationFrame(draw);
    const off = onResting((r) => {
      if (!r && !raf && !isStill()) raf = requestAnimationFrame(draw);
    });
    return () => {
      cancelAnimationFrame(raf);
      off();
      if (gl) cv.remove();
    };
  }, [host, canvas, gl, look, pressed]);
}

/** Distance from a point to a pointy-top hexagon (centre cx, cy; corner radius r); 0 inside. */
function hexDistance(px: number, py: number, cx: number, cy: number, r: number): number {
  const pts = Array.from({ length: 6 }, (_, k) => {
    const a = (Math.PI / 3) * k - Math.PI / 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  });
  let inside = true;
  let best = Infinity;
  for (let k = 0; k < 6; k++) {
    const [ax, ay] = pts[k]!;
    const [bx, by] = pts[(k + 1) % 6]!;
    if ((bx - ax) * (py - ay) - (by - ay) * (px - ax) < 0) inside = false;
    const L = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / L));
    best = Math.min(best, Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay))));
  }
  return inside ? 0 : best;
}

/** The button's size before any shrinking (as the style sheet's --eo: phones 64 px, PCs bigger). */
function naturalSize(field?: HTMLElement): number {
  const w = window.innerWidth;
  const vmin = Math.min(window.innerWidth, window.innerHeight) / 100;
  if (w < 600 || (scope() !== document && (field?.clientHeight ?? 999) < 420)) return 64;
  if (w >= 1280) return Math.max(110, Math.min(172, 15 * vmin));
  return Math.max(96, Math.min(150, 13 * vmin));
}

/**
 * Where the button goes (designer 2026-11-16: never over a sector): the free place nearest the
 * lower right corner of the Field where the whole round button misses every sector; if none at
 * its full size, it is made smaller (down to 56 px) until one is found. Worked out again whenever
 * the Field changes size.
 */
function usePlace(btn: React.RefObject<HTMLButtonElement | null>) {
  const [place, setPlace] = useState<{ x: number; y: number; d: number } | undefined>();
  useLayoutEffect(() => {
    let last = "";
    const work = () => {
      const b = btn.current;
      const field = scope().querySelector<HTMLElement>(".field");
      const host = b?.offsetParent as HTMLElement | null;
      if (!b || !field || !host) return;
      const fr = field.getBoundingClientRect();
      const hr = host.getBoundingClientRect();
      const key = `${field.dataset.sectors}|${field.dataset.tile}|${fr.width}x${fr.height}|${hr.left - fr.left},${hr.top - fr.top}|${window.innerWidth}x${window.innerHeight}`;
      if (key === last) return;
      last = key;
      const sectors: [number, number][] = Object.values(JSON.parse(field.dataset.sectors ?? "{}"));
      const r = Number(field.dataset.tile ?? 0) / 2;
      // The size the style sheet gives it (the --eo size), before any shrinking.
      const full = naturalSize(field);
      const gap = 4;
      const fits = (x: number, y: number, d: number) => sectors.every(([sx, sy]) => hexDistance(x, y, sx, sy, r) >= d / 2 + gap);
      let found: { x: number; y: number; d: number } | undefined;
      for (let d = full; !found && d >= 56; d = d > 56 && d * 0.88 < 56 ? 56 : d * 0.88) {
        let best = Infinity;
        const m = d / 2 + 6;
        for (let y = fr.height - m; y >= m; y -= 4)
          for (let x = fr.width - m; x >= m; x -= 4) {
            const far = Math.hypot(fr.width - m - x, fr.height - m - y);
            if (far < best && fits(x, y, d)) {
              best = far;
              found = { x, y, d };
            }
          }
        if (d === 56) break;
      }
      found ??= { x: fr.width - 34, y: fr.height - 34, d: 56 };
      const next = { x: Math.round(found.x + fr.left - hr.left), y: Math.round(found.y + fr.top - hr.top), d: Math.round(found.d) };
      setPlace((old) => (old && old.x === next.x && old.y === next.y && old.d === next.d ? old : next));
    };
    work();
    const timer = window.setInterval(work, 500);
    window.addEventListener("resize", work);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", work);
    };
  }, [btn]);
  return place;
}

/** The board's middle and reach on the page. */
function boardOf(): { x: number; y: number; r: number } {
  const field = scope().querySelector<HTMLElement>(".field");
  const f = field?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
  const at: [number, number][] = Object.values(JSON.parse(field?.dataset.sectors ?? "{}"));
  if (!at.length) return { x: f.left + f.width / 2, y: f.top + f.height / 2, r: f.height / 2 };
  const x = at.reduce((a, q) => a + q[0], 0) / at.length;
  const y = at.reduce((a, q) => a + q[1], 0) / at.length;
  return { x: f.left + x, y: f.top + y, r: Math.max(...at.map((q) => Math.hypot(q[0] - x, q[1] - y))) + Number(field?.dataset.tile ?? 80) / 2 };
}

/** `shown`, `first`: the look and version the Animations gallery is about, whatever the Feature says. */
export function EndOverload(p: { onEnd: () => void; shown?: EndButton; first?: boolean }) {
  const [burst, setBurst] = useState(false);
  const still = noFlying();
  const plasma = useRef<HTMLCanvasElement>(null);
  const host = useRef<HTMLSpanElement>(null);
  const pressed = useRef(0);
  const [gl] = useState(() => (p.first ? undefined : buttonGl()));
  const self = useRef<HTMLButtonElement>(null);
  const [look, setLook] = useState<EndButton>(p.shown ?? features().endButton);
  useEffect(() => (p.shown ? undefined : onFeatures(() => setLook(features().endButton))), [p.shown]);
  useLook(host, plasma, gl, look, pressed);
  const place = usePlace(self);
  // Where the button is, for Exposure's look after it is pressed (exposureFx.ts; round 28).
  const remember = () => {
    const r = self.current?.getBoundingClientRect();
    if (!r || r.width <= 0) return;
    endOverloadAt.x = r.left + r.width / 2;
    endOverloadAt.y = r.top + r.height / 2;
    endOverloadAt.r = r.width / 2;
  };
  useLayoutEffect(remember, [place]);
  return (
    <button
      ref={self}
      className={`end-overload ${look === "sun" && !gl ? "" : `eo-look eo-${look}`} ${burst ? (gl ? "going" : "bursting") : ""} ${place ? "placed" : ""}`}
      data-eo-look={look}
      style={place ? ({ left: place.x - place.d / 2, top: place.y - place.d / 2, width: place.d, height: place.d, fontSize: place.d < 80 ? 10 : undefined } as React.CSSProperties) : { visibility: "hidden" }}
      title="No Alert tokens remain (9.2)"
      disabled={burst}
      onClick={() => {
        remember();
        sfx("end-button");
        if (still) return p.onEnd();
        // It lets go in its look's own way over the page; the Overload ends while its light still runs out.
        const st = gl && battleNow();
        if (st) {
          pressed.current = fxNow();
          setBurst(true);
          // By the effects' own clock, so a picture held still for the gallery waits too.
          const at = pressed.current + 1000 * endSplash(st, look, endOverloadAt, boardOf());
          const wait = window.setInterval(() => {
            if (fxNow() < at) return;
            window.clearInterval(wait);
            p.onEnd();
          }, 15);
          return;
        }
        const ms = playEndBurst(look, endOverloadAt.x, endOverloadAt.y, endOverloadAt.r);
        if (!ms) return p.onEnd();
        setBurst(true);
        window.setTimeout(p.onEnd, Math.max(200, ms - 180));
      }}
    >
      {gl ? (
        <span ref={host} aria-hidden="true" />
      ) : (
        <canvas ref={plasma} className="eo-plasma" aria-hidden="true" style={{ width: `${CORONAL_REACH * 100}%`, height: `${CORONAL_REACH * 100}%` }} />
      )}
      <span className="eo-core" aria-hidden="true" />
      <span className="eo-label">
        End the
        <br />
        Overload
      </span>
    </button>
  );
}
