/**
 * The logo gate (designer 2026-11-16, "return the old transition"; in 3D since 2026-12-25): the move from
 * one setup screen to the next. Two armoured blast doors slam shut over the screen, their teeth locking
 * into each other; the plug with the game's mark drops into the collar on the join, turns and locks; the
 * word comes up; behind the closed doors the next screen is put in place; then the plug opens like an
 * eye, the mark flies at the viewer as light and the doors part on the new screen (gate/scene.ts).
 *
 * The first version (drawn by the page itself, below) plays where the 3D one cannot be drawn, is not
 * ready yet, or the lighter films are chosen: a gate never waits to get ready. Silent.
 *
 * It lives outside the screens (GateHost, mounted once by the App), so it can close over one screen
 * and open on another (the briefing over the game, one Mission Preparation over the next).
 * Every style uses it; the style gives its colours (accent, doors). Screen only, no rule.
 */

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { filmOver } from "../film/cover.js";
import { GATE } from "./gate/doors.js";
import { fit, gateFailed, gateReady, gateScene, lightOf, warmGate } from "./gate/scene.js";
import { ms } from "./hud.js";
import { readPref } from "./prefs.js";
import { playGate } from "./soundHooks.js";
import { briefStyle } from "./styles/index.js";

/** The whole gate at Normal speed, ms. */
export const GATE_MS = GATE.total * 1000;
/** The first version: its doors are shut from 22% to 70%; the screen swaps at MID. */
export const FIRST_GATE_MS = 2200;
const MID = 0.48;
/** While the next screen is put in place, one late picture moves the 3D gate on by this much at most, s: it is waited for behind shut doors. */
const STEP = 0.07;
/** But never longer than this over its length, ms: then the doors are simply gone. */
const GRACE = 1500;
/** Seconds: holds the 3D gate at this moment (the gallery's pictures). */
const HOLD = "aphelion5.gateAt";

interface Run {
  id: number;
  title: string;
  sub: string;
  acc: string;
  total: number;
  /** Drawn in 3D. */
  hd: boolean;
  /** performance.now() when it ends (3D: worked out again with every picture). */
  end: number;
  mid: () => void;
  finish: () => void;
}
let cur: Run | undefined;
let next = 1;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Is a gate on screen (taps wait for it)? */
export function gateBusy(): boolean {
  return !!cur;
}

/** How long until the gate on screen has opened again, ms (0: none). */
export function gateLeft(): number {
  return cur ? Math.max(0, cur.end - performance.now()) : 0;
}
/** How long until its doors begin to part, ms (0: none, or parting already). */
export function gateShut(): number {
  if (!cur) return 0;
  return Math.max(0, cur.end - performance.now() - cur.total * (cur.hd ? (GATE.total - GATE.unlock) / GATE.total : 0.3));
}

/**
 * Close the gate, call `onMid` behind the closed doors (put the next screen in place there), open
 * again, then `onEnd`. With reduced motion or Instant speed: both at once, no gate. `first`: the first version.
 */
export function runGate(o: { title: string; sub?: string; acc?: string; first?: boolean; onMid: () => void; onEnd?: () => void }): void {
  const hd = !o.first && gateReady();
  const total = ms(hd ? GATE_MS : FIRST_GATE_MS);
  if (total <= 0) {
    o.onMid();
    o.onEnd?.();
    return;
  }
  playGate(((hd ? GATE.slam / GATE.total : 0.2) * total) / 1000);
  let midDone = false;
  let over = false;
  const run: Run = {
    id: next++,
    title: o.title,
    sub: o.sub ?? "",
    acc: o.acc ?? briefStyle().acc,
    total,
    hd,
    end: performance.now() + total,
    mid() {
      if (midDone) return;
      midDone = true;
      o.onMid();
    },
    finish() {
      if (over) return;
      over = true;
      // Whatever happened to the pictures, the next screen is there.
      try {
        run.mid();
      } finally {
        if (cur === run) cur = undefined;
        emit();
        o.onEnd?.();
      }
    },
  };
  cur = run;
  emit();
  if (hd) {
    // The pictures lead (Gate3d); a hidden page draws none, so the clock on the wall has the last word.
    setTimeout(run.mid, total * (GATE.mid / GATE.total) + 400);
    if (!readPref(HOLD)) setTimeout(run.finish, total + GRACE);
  } else {
    setTimeout(run.mid, total * MID);
    setTimeout(run.finish, total);
  }
}

const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f));
const read = () => cur;

/** Mounted once, at the top of the App: draws the gate whenever one runs. */
export function GateHost() {
  const g = useSyncExternalStore(subscribe, read, read);
  // The 3D gate gets ready while the menu is quiet, not under a film.
  useEffect(() => warmGate(() => filmOver() || !!cur), []);
  if (!g || typeof document === "undefined") return null;
  return createPortal(g.hd ? <Gate3d key={g.id} run={g} /> : <Gate key={g.id} run={g} />, document.body);
}

/** The 3D gate: its canvas, and the word on a plate under the mark. */
function Gate3d({ run }: { run: Run }) {
  const box = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scene = gateScene();
    const el = box.current;
    if (!scene || !el) return run.finish();
    el.prepend(scene.canvas);
    const acc = lightOf(run.acc);
    const speed = (GATE.total * 1000) / run.total;
    let t = 0;
    let last = 0;
    let raf = 0;
    let off = false;
    const done = () => {
      if (off) return;
      off = true;
      cancelAnimationFrame(raf);
      scene.over();
    };
    const frame = (now: number) => {
      if (off) return;
      const held = Number(readPref(HOLD)) || 0;
      t = held > 0 ? held : t + (last ? Math.min(t >= GATE.mid - 0.1 && t < GATE.unlock ? STEP : 0.25, Math.max(0, now - last) / 1000) * speed : 0);
      last = now;
      if (held > 0) el.dataset.held = String(held);
      else delete el.dataset.held;
      const [w, h] = [window.innerWidth, window.innerHeight];
      try {
        if (t >= GATE.total) return run.finish();
        run.end = performance.now() + ((GATE.total - t) * 1000) / speed;
        scene.draw(t, w, h, acc);
        const p = word.current;
        if (p) {
          // Under the collar, whatever the screen's shape.
          p.style.top = `${(h / 2) * (1 + 0.80 * fit(w, h).s)}px`;
          p.classList.toggle("on", t >= GATE.plug + 0.04 && t < GATE.open - 0.06);
        }
        if (t >= GATE.mid) run.mid();
        raf = requestAnimationFrame(frame);
      } catch (e) {
        done();
        gateFailed(e);
        run.finish();
      }
    };
    frame(performance.now());
    return done;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={box} className="gate g3" data-gate={run.id} data-gate-hd="" role="status" aria-live="polite" style={{ "--acc": run.acc, "--gt": `${run.total}ms` } as React.CSSProperties}>
      <div ref={word} className="gt-plate">
        <div className="t">{run.title}</div>
        {run.sub && <div className="s">{run.sub}</div>}
      </div>
    </div>
  );
}

/** Rays and sparks at fixed angles, so every gate looks the same. */
const RAYS = Array.from({ length: 14 }, (_, i) => (i * 360) / 14 + (i % 2 ? 7 : -4));
const SPARKS = Array.from({ length: 28 }, (_, i) => ({
  a: (i * 137.5) % 360,
  d: 26 + ((i * 53) % 34),
  s: 2 + (i % 3),
}));
const HEX = "0,-30 26,-15 26,15 0,30 -26,15 -26,-15";

/** The first version (2026-11-16). */
function Gate({ run }: { run: Run }) {
  return (
    <div className="gate" data-gate={run.id} role="status" aria-live="polite" style={{ "--gt": `${run.total}ms`, "--acc": run.acc } as React.CSSProperties}>
      <div className="gt-shake">
        <div className="gt-door top">
          <i className="gt-lip" />
        </div>
        <div className="gt-door bot">
          <i className="gt-lip" />
        </div>
        <div className="gt-seam" />
        <div className="gt-wave" />
        <div className="gt-wave w2" />
        <div className="gt-rays">
          {RAYS.map((a, i) => (
            <i
              key={i}
              style={
                {
                  "--a": `${a}deg`,
                  "--l": `${34 + ((i * 29) % 30)}vmax`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
        <div className="gt-sparks">
          {SPARKS.map((p, i) => (
            <i
              key={i}
              style={
                {
                  "--a": `${p.a}deg`,
                  "--d": `${p.d}vmin`,
                  "--s": `${p.s}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
        <div className="gt-core">
          <svg viewBox="-100 -100 200 200" fill="none" stroke="rgb(var(--acc))" aria-hidden="true">
            <g className="gt-r1">
              <g className="gt-spin slow">
                <circle r="90" strokeWidth="1" strokeDasharray="34 9" />
                <circle r="96" strokeWidth="2.6" strokeDasharray="3 21" opacity="0.8" />
              </g>
            </g>
            <g className="gt-r2">
              <g className="gt-spin rev">
                <circle r="70" strokeWidth="1.6" strokeDasharray="70 14 6 14" />
                <path d="M-70 0h-11M70 0h11M0 -70v-11M0 70v11" strokeWidth="2.2" />
              </g>
            </g>
            <g className="gt-br" strokeWidth="3" strokeLinecap="square" stroke="#fff">
              <path d="M-56 -38v-18h18M56 -38v-18h-18M-56 38v18h18M56 38v18h-18" />
            </g>
            <g className="gt-orbits">
              <g className="gt-spin orbit">
                <g transform="rotate(-24)">
                  <ellipse rx="56" ry="22" strokeWidth="1.8" />
                  <circle className="gt-dot" cx="-56" cy="0" r="3.8" fill="rgb(251 191 36)" stroke="none" />
                </g>
              </g>
              <g className="gt-spin orbit rev">
                <ellipse rx="56" ry="22" transform="rotate(24)" strokeWidth="0.8" opacity="0.6" />
              </g>
            </g>
            <polygon className="gt-hex" points={HEX} strokeWidth="2.6" pathLength={1} fill="rgb(var(--acc) / 0.12)" />
            <text className="gt-five" y="10" textAnchor="middle" fontSize="28" fontWeight="800" fill="#fff" stroke="none">
              5
            </text>
          </svg>
          <div className="gt-word">
            <div className="t">{run.title}</div>
            {run.sub && <div className="s">{run.sub}</div>}
          </div>
        </div>
        <div className="gt-flash" />
      </div>
    </div>
  );
}
