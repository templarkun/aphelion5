/**
 * Turning a unit as it is revealed or placed (3.7; designer 2027-01-02: "upgrade the look of Units rotation
 * buttons ... Sometimes it's hard to tap when I want to tap for unit action or tap to rotate").
 * Two ways (Feature `turnUnit`):
 * - on the unit: two discs of dark glass on its left and right, between its badges and its tokens;
 * - the turn bar: two thumb-sized buttons in a free part of the Field and a thin outline on the unit, so
 *   every tap on the unit itself is an action. Also used when a tag ("1 damage") lies over the unit.
 * Nothing here answers the question: the next action keeps the facing shown ("Done" when one is needed).
 */

import { useLayoutEffect, useState } from "react";
import type { TurnUnitMode } from "./features.js";
import { HudIcon } from "./HudIcon.js";
import { UnitGlyph } from "./UnitGlyph.js";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Whether the turn bar is used: always, or only where the finger is the pointer. */
export const usesTurnBar = (mode: TurnUnitMode, touch: boolean): boolean => mode === "bar" || (mode === "touch" && touch);

const touchScreen = (): boolean => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

/** Where the bar covers the least of the tiles (`r`: how far a tile reaches) and nothing in `keep`; the foot of the Field first. */
export function barPlace(field: { w: number; h: number }, bar: { w: number; h: number }, tiles: [number, number][], r: number, keep: Box[] = []): { x: number; y: number } {
  const gap = 10;
  const xs = [(field.w - bar.w) / 2, gap, field.w - bar.w - gap];
  let best = { x: xs[0]!, y: field.h - bar.h - gap, cost: Infinity };
  for (const y of [field.h - bar.h - gap, gap])
    for (const x of xs) {
      let cost = 0;
      for (const [tx, ty] of tiles) {
        const d = Math.hypot(Math.max(x - tx, 0, tx - x - bar.w), Math.max(y - ty, 0, ty - y - bar.h));
        cost += Math.max(0, r - d);
      }
      for (const k of keep) if (x < k.x + k.w && k.x < x + bar.w && y < k.y + k.h && k.y < y + bar.h) cost += 10 * r;
      if (cost < best.cost - 0.5) best = { x, y, cost };
    }
  return { x: best.x, y: best.y };
}

/** A tile with an arrow sweeping round it. */
function TurnIcon({ dir }: { dir: 1 | -1 }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden style={dir === -1 ? { transform: "scaleX(-1)" } : undefined}>
      <g className="turn-sweep">
        <path d="M5.1 16A8 8 0 1 1 18.9 16" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" />
        <path d="M22.6 14.9 17.4 20.6 15.3 13.2Z" fill="currentColor" />
      </g>
      <path d="M12 8.6 15 10.3V13.7L12 15.4 9 13.7V10.3Z" fill="currentColor" opacity={0.55} />
    </svg>
  );
}

interface Place {
  /** The unit's middle on the screen, and its tile's height. */
  x: number;
  y: number;
  tile: number;
  bar: { x: number; y: number };
}

export function TurnUnit(p: { unitId: string; facing: number; mode: TurnUnitMode; covered: boolean; onTurn: (dir: 1 | -1) => void; done?: (() => void) | undefined }) {
  const bar = p.covered || usesTurnBar(p.mode, touchScreen());
  const size = { w: p.done ? 232 : 138, h: 54 };
  const [at, setAt] = useState<Place | undefined>();
  useLayoutEffect(() => {
    const place = () => {
      const field = document.querySelector<HTMLElement>(".field");
      const spot = (JSON.parse(field?.dataset.rotate ?? "[]") as { x: number; y: number }[])[0];
      // Once the reveal has played (the tile is not drawn before).
      if (!field || !spot || field.dataset.anim === "1") return setAt((old) => (spot ? old : undefined));
      const r = field.getBoundingClientRect();
      const tile = Number(field.dataset.tile ?? 80);
      const tiles = Object.values(JSON.parse(field.dataset.sectors ?? "{}") as Record<string, [number, number]>);
      const keep = [...document.querySelectorAll(".end-overload, .pick-foot")].map((e) => e.getBoundingClientRect()).map((b) => ({ x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height }));
      const b = barPlace({ w: r.width, h: r.height }, size, tiles, tile * 0.48, keep);
      const next = { x: r.left + spot.x, y: r.top + spot.y, tile, bar: { x: r.left + b.x, y: r.top + b.y } };
      setAt((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    place();
    const timer = window.setInterval(place, 120);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [size.w]);
  if (!at) return null;
  const button = (dir: 1 | -1, style?: React.CSSProperties) => (
    <button
      key={dir}
      className={`turn-btn ${dir === 1 ? "cw" : "ccw"}`}
      data-turn={dir}
      style={style}
      aria-label={`Turn ${p.unitId} ${dir === 1 ? "clockwise" : "anticlockwise"}`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        p.onTurn(dir);
      }}
    >
      <TurnIcon dir={dir} />
    </button>
  );
  if (!bar) {
    const d = Math.round(Math.min(46, Math.max(22, at.tile * 0.2)));
    return (
      <>
        <div className="turn-ui" data-facing={p.facing}>{([-1, 1] as const).map((dir) => button(dir, { left: at.x + dir * at.tile * 0.215, top: at.y + at.tile * 0.045, width: d, height: d }))}</div>
        {p.done && (
          <button className="primary facing-done" onClick={p.done}>
            <HudIcon text="Done" /> Done
          </button>
        )}
      </>
    );
  }
  return (
    <div className="turn-ui" data-facing={p.facing}>
      <svg className="turn-mark" viewBox="-50 -50 100 100" style={{ left: at.x, top: at.y, width: at.tile, height: at.tile }} aria-hidden>
        <path d="M0 -46 39.8 -23V23L0 46 -39.8 23V-23Z" />
      </svg>
      <div className="turn-bar" role="group" aria-label={`Turn ${p.unitId}`} style={{ left: at.bar.x, top: at.bar.y, width: size.w, height: size.h }} onPointerDown={(e) => e.stopPropagation()}>
        {button(-1)}
        <span className="turn-who">
          <UnitGlyph id={p.unitId} size={30} />
        </span>
        {button(1)}
        {p.done && (
          <button className="facing-done" onClick={p.done}>
            <HudIcon text="Done" /> Done
          </button>
        )}
      </div>
    </div>
  );
}
