/**
 * The Flagship on the Vessel screen (designer 2026-12-24): the real ship in 3D (shipScene.ts), slowly turning;
 * drag to turn her, touch a Bay (here or in the list of Bays) and she turns to show it. First, and wherever she
 * cannot be drawn (no fast graphics, the lighter films chosen, a Company without a ship of its own yet), the
 * blueprint (VesselSchematic.tsx). Still with reduced motion, though she can be turned by hand. Screen only.
 */

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement } from "react";
import type { CompanyDef } from "../../../data/company.js";
import { filmOver, onUncovered } from "../../film/cover.js";
import { filmNow } from "../../film/FilmFps.js";
import { wantsHighDetail } from "../../film/films.js";
import { isStill } from "../../motion.js";
import { SOFT, light } from "../../outro/hd/kit.js";
import { rgbOf } from "../../outro/loss/kit.js";
import { companyTheme } from "../../outro/themes.js";
import { readPref } from "../prefs.js";
import { VesselSchematic } from "../VesselSchematic.js";
import { BAY_SPOTS, BUILD, createShipScene, FIRST_VIEW, type ShipScene } from "./shipScene.js";

/** Turning by herself, radians a second; how soon after a touch she begins again, ms. */
const TURNING = 0.16;
const REST = 2200;
const PITCH = [-0.45, 1.3] as const;

export function ShipView({ company, bay, onBay }: { company: CompanyDef; bay: number | undefined; onBay: (n: number | undefined) => void }): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const marks = useRef<(HTMLDivElement | null)[]>([]);
  const [on, setOn] = useState(false);
  const [held, setHeld] = useState(false);
  const want = useRef(bay);
  want.current = bay;
  const view = useRef({ yaw: FIRST_VIEW.yaw as number, pitch: FIRST_VIEW.pitch as number, vy: 0, vp: 0, drag: undefined as undefined | { id: number; x: number; y: number }, touched: -1e9, wake: () => {} });

  useEffect(() => {
    const cv = canvas.current;
    const g = cv?.getContext("2d");
    const el = box.current;
    if (!cv || !g || !el || !BAY_SPOTS[company.id]) return;
    const soft = readPref(SOFT) === "1";
    if (!soft && !wantsHighDetail()) return;
    let scene: ShipScene | undefined;
    let raf = 0;
    let start = 0;
    let last = 0;
    let seen = true;
    let shown = "";
    let sleeping = false;
    const v = view.current;
    const spots = BAY_SPOTS[company.id]!;
    const lit = spots.map(() => 0);
    const ink = light(rgbOf(companyTheme(company.id).primary));
    const still = isStill();
    const stop = (why: unknown): void => {
      console.warn("The ship cannot be drawn here; her blueprint is shown instead.", why);
      scene?.dispose();
      scene = undefined;
      setOn(false);
    };
    const tick = (now: number): void => {
      raf = 0;
      try {
        scene ??= createShipScene(company.id, soft);
        if (!scene) return;
        if (!start) {
          if (!scene.warm()) return void (raf = requestAnimationFrame(tick));
          start = now;
          last = now;
        }
        const dt = Math.min(0.05, (now - last) / 1000);
        // By herself she turns at half the pictures: calm on the battery, and just as smooth.
        const busy = v.drag !== undefined || want.current !== undefined || now - start < 3000 || Math.abs(v.vy) + Math.abs(v.vp) > 0.02;
        if (!busy && dt < 0.03) return void (raf = requestAnimationFrame(tick));
        last = now;
        const t = still ? BUILD.to + 1 : (now - start) / 1000;
        const spot = want.current === undefined ? undefined : spots[want.current - 1];
        if (!v.drag) {
          if (spot) {
            // The short way round to the view that shows the Bay.
            const k = still ? 1 : 1 - Math.exp(-dt * 4.5);
            const turn = Math.atan2(Math.sin(spot.yaw - v.yaw), Math.cos(spot.yaw - v.yaw));
            v.yaw += turn * k;
            v.pitch += (spot.pitch - v.pitch) * k;
            v.vy = v.vp = 0;
            v.touched = now;
          } else {
            v.yaw += v.vy * dt;
            v.pitch = Math.min(PITCH[1], Math.max(PITCH[0], v.pitch + v.vp * dt));
            const slow = Math.exp(-dt * 3.2);
            v.vy *= slow;
            v.vp *= slow;
            if (!still) {
              const free = Math.min(1, Math.max(0, (now - v.touched - REST) / 900));
              v.yaw += TURNING * free * dt;
              v.pitch += (FIRST_VIEW.pitch - v.pitch) * free * (1 - Math.exp(-dt * 0.7));
            }
          }
        }
        for (let i = 0; i < lit.length; i++) lit[i]! += ((want.current === i + 1 ? 1 : 0) - lit[i]!) * (still ? 1 : 1 - Math.exp(-dt * 8));
        const [w, h] = [cv.clientWidth, cv.clientHeight];
        if (w >= 8 && h >= 8) {
          const zoom = cv.getBoundingClientRect().width / w || 1;
          const k = Math.min(2, (window.devicePixelRatio || 1) * zoom);
          const [pw, ph] = [Math.round(w * k), Math.round(h * k)];
          if (cv.width !== pw || cv.height !== ph) [cv.width, cv.height] = [pw, ph];
          g.setTransform(pw / w, 0, 0, ph / h, 0, 0);
          scene.draw(g, w, h, { yaw: v.yaw, pitch: v.pitch, t, lit, ink }).forEach((m, i) => {
            const e = marks.current[i];
            if (!e) return;
            e.style.transform = `translate(${(m.x * w).toFixed(1)}px, ${(m.y * h).toFixed(1)}px)`;
            e.style.opacity = String(Math.round((want.current === i + 1 ? 1 : 0.35 + 0.65 * m.seen) * 20) / 20);
          });
          const deg = `${Math.round((((v.yaw * 180) / Math.PI) % 360 + 360) % 360)}`;
          if (deg !== shown) el.dataset.yaw = shown = deg;
          if (!el.dataset.ship) {
            el.dataset.ship = "1";
            setOn(true);
          }
        }
        // Standing still: nothing to draw until she is touched.
        if (still && !v.drag && Math.abs(v.vy) + Math.abs(v.vp) < 0.02 && now - v.touched > 600) return void (sleeping = true);
        if (seen && !filmOver()) raf = requestAnimationFrame(tick);
      } catch (e) {
        stop(e);
      }
    };
    const wake = (): void => {
      if (raf || (start && !scene)) return;
      sleeping = false;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    v.wake = wake;
    // Out of sight she is not drawn.
    const eye = new IntersectionObserver((list) => {
      seen = list.some((x) => x.isIntersecting);
      if (seen) wake();
    });
    eye.observe(el);
    // Nor under a film; she goes on when it is over.
    const back = onUncovered(() => seen && !(still && sleeping) && wake());
    const size = new ResizeObserver(() => sleeping && wake());
    size.observe(el);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      eye.disconnect();
      back();
      size.disconnect();
      v.wake = () => {};
      scene?.dispose();
      filmNow.note = "";
      delete el.dataset.ship;
    };
  }, [company.id]);
  useEffect(() => view.current.wake(), [bay]);

  const down = (e: PointerEvent<HTMLDivElement>): void => {
    if (!on || (e.target as Element).closest("button")) return;
    view.current.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    view.current.vy = view.current.vp = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
    setHeld(true);
    onBay(undefined);
    view.current.wake();
  };
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const v = view.current;
    if (!v.drag || v.drag.id !== e.pointerId) return;
    const k = 5.2 / Math.max(200, e.currentTarget.getBoundingClientRect().width);
    const [dx, dy] = [(e.clientX - v.drag.x) * k, (e.clientY - v.drag.y) * k];
    v.yaw += dx;
    v.pitch = Math.min(PITCH[1], Math.max(PITCH[0], v.pitch + dy));
    // What is left of the push when she is let go.
    v.vy = v.vy * 0.6 + dx * 60 * 0.4;
    v.vp = v.vp * 0.6 + dy * 60 * 0.4;
    v.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    v.touched = performance.now();
  };
  const up = (e: PointerEvent<HTMLDivElement>): void => {
    const v = view.current;
    if (!v.drag || v.drag.id !== e.pointerId) return;
    if (performance.now() - v.touched > 80) v.vy = v.vp = 0;
    v.drag = undefined;
    v.touched = performance.now();
    setHeld(false);
  };
  const keys = (e: KeyboardEvent<HTMLDivElement>): void => {
    const by = { ArrowLeft: [-1.4, 0], ArrowRight: [1.4, 0], ArrowUp: [0, 0.8], ArrowDown: [0, -0.8] }[e.key];
    if (!by || !on || e.target !== e.currentTarget) return;
    e.preventDefault();
    view.current.vy = by[0]!;
    view.current.vp = by[1]!;
    view.current.touched = performance.now();
    view.current.wake();
  };

  return (
    <div
      ref={box}
      className={`sv ${on ? "on" : ""} ${held ? "held" : ""}`}
      data-shipview={company.id}
      {...(on ? { tabIndex: 0, role: "group", "aria-label": `${company.name}, the Flagship in 3D: drag or use the arrow keys to turn her` } : {})}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={keys}
    >
      <div className="sv-plan" aria-hidden={on}>
        <VesselSchematic company={company} bay={bay} onBay={onBay} />
      </div>
      <div className="sv-ship" aria-hidden={!on}>
        <canvas ref={canvas} aria-hidden="true" />
        {on &&
          company.bays.map((b, i) => (
            <div key={b.id} ref={(e) => void (marks.current[i] = e)} className={`sv-bay ${i === 1 ? "down" : "up"} ${bay === b.number ? "sel" : ""}`}>
              <i />
              <button
                type="button"
                data-shipbay={b.number}
                aria-label={`Bay ${b.number}: ${b.ability}`}
                aria-pressed={bay === b.number}
                // Pressed, not hovered: the mark moves away under the mouse as she turns.
                onClick={() => onBay(bay === b.number ? undefined : b.number)}
              >
                <svg viewBox="-13 -14 26 28" aria-hidden="true">
                  <polygon points="0,-13 11.3,-6.5 11.3,6.5 0,13 -11.3,6.5 -11.3,-6.5" style={{ fill: bay === b.number ? "#fff" : "var(--bf-node)" }} stroke="#fff" strokeWidth="1.4" />
                  <text y="4" textAnchor="middle" fontSize="11.5" fontWeight="700" style={{ fill: bay === b.number ? "var(--bf-dark-ink)" : "#fff" }} fontFamily="system-ui, sans-serif">
                    {b.number}
                  </text>
                </svg>
              </button>
            </div>
          ))}
        <div className="sv-foot" aria-hidden="true">
          <span>
            {company.id} · {company.bays.length} BAYS
          </span>
          <span>DRAG TO TURN</span>
        </div>
      </div>
    </div>
  );
}
