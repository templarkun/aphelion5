/**
 * The logo gate in 3D: its moments, and its doors as solid bodies (Gate.tsx, scene.ts). Two armoured
 * doors of hexagonal plates, their edges the zigzag between two rows of hexagons, so that they lock into
 * each other; half a collar on each; in the collar a plug of six wedges that opens like an eye; a toothed
 * ring that turns the lock, six bolts, two orbits. Plain geometry; no game data.
 *
 * Measure: x right, y up, z towards the viewer; the shut doors' face lies at z = 0.
 */

import { Build, bevel, clip, moved, prism, type Solid } from "../../celebrate/hd/solid.js";
import type { V3 } from "../styles/intro2/math3.js";

/** Seconds at Normal speed: the doors meet, the plug lands, the lock closes, the next screen is put in place, it unlocks, the doors part, gone. */
export const GATE = { slam: 0.38, plug: 0.62, lock: 0.84, mid: 0.98, unlock: 1.2, open: 1.36, total: 2.0 } as const;

/** The parts that move by themselves. */
export const PART = { top: 0, bottom: 1, wedge: 2, ring: 8, bolt: 9, orbitA: 15, orbitB: 16 } as const;
export const PARTS = 17;
/** What a face is made of (shaders.ts). */
export const M = { base: 0, plate: 1, bare: 2, glow: 3, gold: 4, plug: 5 } as const;

/** A hexagonal plate, corner to centre. */
export const CELL = 0.25;
/** The plug's radius; the collar round it. */
export const PLUG = 0.44;
const COLLAR = 0.66;
/** How far the doors reach sideways and up (the widest screen, the tallest phone). */
const REACH = { x: 3.9, y: 2.7 } as const;

/** Numbers a corner: place 3, normal 3, material, part, the middle of its plate 2 (or 99: not a plate). */
export const STRIDE = 10;

/** An upright body of solid.ts laid down to face the viewer. */
const lay = (s: Solid, x = 0, y = 0): Solid => moved(s, (p): V3 => [p[0] + x, -p[2] + y, p[1]]);
const box = (w: number, h: number, z0: number, z1: number, mat: number): Solid => moved(prism(4, Math.SQRT1_2, Math.SQRT1_2, z0, z1, mat, Math.PI / 4), (p) => [p[0] * w, p[1], p[2] * h]);
const at = (s: Solid, a: number, r: number): Solid => moved(s, (p): V3 => [Math.cos(a) * (p[0] + r) - Math.sin(a) * p[1], Math.sin(a) * (p[0] + r) + Math.cos(a) * p[1], p[2]]);

/** The gate's bodies as triangles. */
export function buildGate(): { data: Float32Array; count: number } {
  const out: number[] = [];
  const put = (s: Solid | undefined, part: number, c: readonly [number, number] = [99, 99]): void => {
    if (!s) return;
    const b = new Build();
    b.add(s);
    for (let i = 0; i < b.data.length; i += 9) out.push(...b.data.slice(i, i + 6), b.data[i + 7]!, part, c[0], c[1]);
  };
  // A small number of its own for every plate, the same in every gate.
  const own = (i: number, j: number, k: number): number => {
    const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const W = Math.sqrt(3) * CELL;
  for (const side of [1, -1] as const) {
    const part = side > 0 ? PART.top : PART.bottom;
    for (let j = 0; ; j++) {
      const y0 = (0.75 + 1.5 * j) * CELL;
      if (y0 > REACH.y) break;
      for (let i = -9; i <= 9; i++) {
        const x0 = (i + (j % 2 ? 0.5 : 0) + 0.25) * W;
        // The lower door is the upper one turned half round, so their teeth fit.
        const [x, y] = [x0 * side, y0 * side];
        const d = Math.hypot(x, y);
        if (Math.abs(x) > REACH.x || d < PLUG * 0.62) continue;
        const c = [x, y] as const;
        put(lay(prism(6, CELL * 1.002, CELL * 1.002, -0.2, -0.045, M.base, Math.PI / 6), x, y), part, c);
        if (d < COLLAR - CELL * 0.45) continue;
        const up = 0.012 + 0.05 * own(i, j, side);
        put(lay(bevel(prism(6, CELL * 0.93, CELL * 0.91, -0.045, up, M.plate, Math.PI / 6), 0.012, M.bare), x, y), part, c);
        const kind = own(i, j, side + 5);
        if (kind < 0.26) for (const q of [-1, 0, 1]) put(moved(lay(box(CELL * 0.72, 0.022, up, up + 0.02, M.bare), 0, q * 0.055), (p): V3 => [p[0] + x, p[1] + y, p[2]]), part, c);
        else if (kind < 0.46) put(lay(bevel(prism(6, CELL * 0.52, CELL * 0.46, up, up + 0.035, M.plate, Math.PI / 6), 0.008, M.bare), x, y), part, c);
        else if (kind < 0.56) put(lay(prism(6, CELL * 0.2, CELL * 0.2, up, up + 0.006, M.glow, Math.PI / 6), x, y), part, c);
        if (kind > 0.5) for (let k = 0; k < 6; k++) put(lay(prism(6, 0.011, 0.009, up, up + 0.012, M.bare), x + Math.cos((k / 6) * 2 * Math.PI + Math.PI / 6) * CELL * 0.76, y + Math.sin((k / 6) * 2 * Math.PI + Math.PI / 6) * CELL * 0.76), part, c);
      }
    }
    // Half the collar: twelve blocks round the plug, six to a door.
    for (let k = 0; k < 6; k++) {
      const a = (side > 0 ? 0 : Math.PI) + ((k + 0.5) / 6) * Math.PI;
      const t = Math.PI / 12;
      const [r0, r1] = [PLUG + 0.012, COLLAR];
      const wedge = prism(4, 1, 1, -0.05, 0.1, M.plate, Math.PI / 4);
      const flat = moved(wedge, (p) => {
        const rr = p[0] > 0 ? r1 : r0;
        const s = p[2] > 0 ? -1 : 1;
        return [rr * Math.cos(t * 0.985), p[1], -s * rr * Math.sin(t * 0.985)];
      });
      put(at(bevel(lay(flat), 0.014, M.bare), a, 0), part);
      put(at(lay(box(0.012, 0.1, 0.1, 0.106, M.glow)), a, COLLAR - 0.035), part);
    }
  }
  // The plug: six wedges, their tips in the middle.
  for (let k = 0; k < 6; k++) {
    const a = ((k + 0.5) / 6) * Math.PI * 2;
    let s: Solid | undefined = lay(prism(6, PLUG, PLUG, -0.16, 0.075, M.plug, 0));
    for (const o of [-1, 1]) {
      const e = a + (o * Math.PI) / 6;
      s = s && clip(s, [-o * Math.sin(e), o * Math.cos(e), 0], 0, M.bare, false);
    }
    put(s && bevel(s, 0.0035, M.bare), PART.wedge + k);
    put(at(bevel(lay(box(0.22, 0.062, -0.06, 0.11, M.bare)), 0.01, M.bare), (k / 6) * Math.PI * 2, COLLAR - 0.06), PART.bolt + k);
    put(at(lay(box(0.05, 0.02, 0.11, 0.116, M.gold)), (k / 6) * Math.PI * 2, COLLAR - 0.02), PART.bolt + k);
  }
  // The toothed ring that turns the lock.
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    put(at(bevel(lay(box(0.05, 0.128, 0.1, 0.15, M.bare)), 0.008, M.bare), a, 0.51), PART.ring);
    if (k % 4 === 0) put(at(bevel(lay(box(0.07, 0.07, 0.15, 0.185, M.plate)), 0.01, M.bare), a, 0.51), PART.ring);
    else if (k % 2 === 0) put(at(lay(box(0.012, 0.07, 0.15, 0.155, M.glow)), a, 0.51), PART.ring);
  }
  // The orbits of the mark: thin hoops, each with its golden bead.
  for (const [part, r] of [[PART.orbitA, 0.6], [PART.orbitB, 0.68]] as const) {
    const N = 48;
    for (let k = 0; k < N; k++) put(at(lay(box(0.02, (r * 2 * Math.PI) / N + 0.001, -0.012, 0.012, k % 8 === 0 ? M.glow : M.bare)), (k / N) * Math.PI * 2, r), part);
    put(at(lay(prism(8, 0.03, 0.03, -0.03, 0.03, M.gold)), 0.4, r), part);
  }
  return { data: new Float32Array(out), count: out.length / STRIDE };
}
