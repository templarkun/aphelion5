/**
 * Mirror Relay (`salvageRelay`, designer 2026-12-06: "Create one salvage mission milestone animation when 5th
 * power token is taken ... Be ambitious."), a fourth piece for the fifth Power Node, in the pool with Grid
 * Online, Fusion Ignition and Charge Cascade, one picked at random per mission (I19). Drawn on the Field in
 * the close-up every kill shares (closeup.ts). Screen only: nothing here is a rule. About 5.2 s:
 *
 * 1. Zoom in on the sector the Power Node left (room above it). Its tile lifts and folds into a floating
 *    crystal (a turning octahedron of glass, lit from the upper left, the three energy colours swirling
 *    inside it as particles, its shadow on the board). Four relay mirrors, the four Power Nodes already
 *    taken, unfold out of light in a crown over it, one by one (playRelayMirror), each a turning hexagonal
 *    plate with a bright rim and a gleam.
 * 2. A lance of light falls from orbit, from above the page, into the crystal (playRelayCharge): a flash, a
 *    ring; the crystal charges, its facets lit from within.
 * 3. The crystal fires a braided beam (three strands, Yellow, Red, Blue, twisting round a white core) at
 *    the first mirror; it turns to face the beam and throws it on (playRelayBounce). Mirror to mirror the
 *    beam draws a five-pointed star over the sector and comes back into the crystal: the star closes
 *    (playRelayLock), "POWER NODES · 4 / 5" turns to "5 / 5".
 * 4. The star flashes white-gold, the crystal blooms in a starburst with a long flat streak; a ring of the
 *    three colours, each a little apart, runs out over the whole Field, every sector's edge catching it.
 *    The mirrors fold into streaks that fly back into the crystal; it sinks into the sector as a gold glint;
 *    the zoom eases back.
 *
 * Energy is drawn with particles (designer 2026-11-20); layered and soft, no bare lines (2026-12-01). The
 * same for every Company (I25).
 */

import { Graphics, type Sprite } from "pixi.js";
import type { Step } from "../anim.js";
import { easeInOut, easeOut } from "../anim.js";
import { playRelayBounce, playRelayCharge, playRelayLock, playRelayMirror } from "../briefing/soundHooks.js";
import { type KillEnv, type KillTarget, type Motes, closeupStep, flat, glowSprite, hexCorners, motes, seq } from "./closeup.js";
import { RELAY, span } from "./timeline.js";

/** The energy colours (Yellow, Red, Blue), a little lighter for light. */
const ENERGY = [0xffd54a, 0xff5a4a, 0x4aa8ff] as const;
const WHITE = 0xffffff;
const GOLD = 0xffd54a;
const PALE = 0xfff2c8;
const GLASS = 0x5b7fd0;
const STEEL = [0x141a2a, 0x24304a, 0x3a4d72] as const;

type Pt = [number, number];

/** The four relay mirrors, a crown over the sector (shares of its radius): low left, high left, high right, low right. */
export const MIRRORS: readonly Pt[] = [
  [-1.85, -0.75],
  [-0.95, -2.05],
  [0.95, -2.05],
  [1.85, -0.75],
];
/** Where mirror i (0-3) stands on the screen. */
export function mirrorAt(i: number, Sx: number, Sy: number, Rs: number): Pt {
  const m = MIRRORS[i]!;
  return [Sx + m[0] * Rs, Sy + m[1] * Rs];
}
/** The beam's way: crystal, then the mirrors in a star's order (every other point of the crown), then the crystal. */
export const STAR_ORDER = [1, 3, 0, 2] as const;
/** When the beam reaches stop h (1-4 the mirrors in STAR_ORDER, 5 the crystal again). */
export const hopEnd = (h: number) => RELAY.relay[0] + RELAY.hop * h;
/** When mirror i (0-3) is struck by the beam. */
export const mirrorHit = (i: number) => hopEnd(STAR_ORDER.indexOf(i as 0 | 1 | 2 | 3) + 1);
/** How far the crystal floats over its sector (share of the radius) at time t. */
export function crystalLift(t: number): number {
  const up = easeOut(span(t, RELAY.form));
  const down = easeInOut(span(t, [RELAY.fold[1] - 0.25, RELAY.back[0] + 0.15]));
  return 0.55 * up * (1 - down);
}

const INSIDE = (() => {
  const r = seq(8803);
  return Array.from({ length: 70 }, (_, i) => ({ a: r() * Math.PI * 2, b: r() * Math.PI, rr: 0.15 + r() * 0.55, speed: 0.8 + r() * 1.6, c: i % 3, size: 0.03 + r() * 0.04 }));
})();
const GATHER = (() => {
  const r = seq(2213);
  return Array.from({ length: 120 }, (_, i) => ({ a: r() * Math.PI * 2, far: 0.9 + r() * 1.4, d: r() * 0.5, c: i % 3, swirl: (r() - 0.5) * 2.4, size: 0.03 + r() * 0.05 }));
})();
const LANCE = (() => {
  const r = seq(6619);
  return Array.from({ length: 70 }, () => ({ off: r(), x: (r() - 0.5) * 0.22, speed: 1.5 + r() * 1.8, size: 0.03 + r() * 0.05 }));
})();
const SPRAY = (() => {
  const r = seq(4471);
  return Array.from({ length: 16 }, () => ({ a: (r() - 0.5) * 2.4, far: 0.4 + r() * 0.9, size: 0.03 + r() * 0.04 }));
})();
const BURST = (() => {
  const r = seq(1337);
  return Array.from({ length: 130 }, (_, i) => ({ a: r() * Math.PI * 2, far: 1.2 + r() * 3.2, c: i % 4, size: 0.035 + r() * 0.06 }));
})();
const RING = (() => {
  const r = seq(9127);
  return Array.from({ length: 150 }, (_, i) => ({ a: (i / 150) * Math.PI * 2 + r() * 0.03, j: (r() - 0.5) * 0.05, size: 0.035 + r() * 0.045 }));
})();

/** A point on the octahedron (unit size), turned by yaw, pitched towards the viewer: screen offset and depth. */
function crystalPoint(v: readonly [number, number, number], yaw: number, pitch: number): [number, number, number] {
  const [x0, y0, z0] = v;
  const x1 = x0 * Math.cos(yaw) + z0 * Math.sin(yaw);
  const z1 = -x0 * Math.sin(yaw) + z0 * Math.cos(yaw);
  const y2 = y0 * Math.cos(pitch) - z1 * Math.sin(pitch);
  const z2 = y0 * Math.sin(pitch) + z1 * Math.cos(pitch);
  return [x1, -y2, z2];
}
/** The octahedron: six corners (top, bottom, four round its waist) and its eight faces. */
const OCTA: readonly (readonly [number, number, number])[] = [
  [0, 1.45, 0],
  [0, -1.15, 0],
  [1, 0, 0],
  [0, 0, 1],
  [-1, 0, 0],
  [0, 0, -1],
];
const FACES: readonly (readonly [number, number, number])[] = [
  [0, 2, 3],
  [0, 3, 4],
  [0, 4, 5],
  [0, 5, 2],
  [1, 3, 2],
  [1, 4, 3],
  [1, 5, 4],
  [1, 2, 5],
];
const LIGHT = (() => {
  const l = [-0.45, -0.6, 0.66];
  const n = Math.hypot(l[0]!, l[1]!, l[2]!);
  return l.map((x) => x / n) as [number, number, number];
})();

/** The crystal: glass faces lit from the upper left, bright edges, the three colours swirling inside. */
function drawCrystal(g: Graphics, hi: Graphics, pm: Motes, x: number, y: number, r: number, t: number, alpha: number, glow: number): void {
  if (alpha <= 0.01 || r < 1) return;
  const yaw = t * 1.3;
  const pitch = 0.38 + 0.06 * Math.sin(t * 1.7);
  const P = OCTA.map((v) => crystalPoint(v, yaw, pitch));
  const faces = FACES.map((f) => {
    const [a, b, c] = f.map((i) => P[i]!) as [[number, number, number], [number, number, number], [number, number, number]];
    // Normal in screen space (y down): cross of two edges.
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    // Faces turned towards the viewer have their normal's depth pointing at us (z > 0 is nearer).
    const out = (a[0] + b[0] + c[0]) * nx + (a[1] + b[1] + c[1]) * ny + (a[2] + b[2] + c[2]) * nz > 0 ? 1 : -1;
    nx *= out;
    ny *= out;
    nz *= out;
    const shade = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
    return { pts: [a, b, c], front: nz > 0, shade, depth: (a[2] + b[2] + c[2]) / 3 };
  });
  faces.sort((p, q) => p.depth - q.depth);
  for (const f of faces) {
    const poly = f.pts.flatMap((p) => [x + p[0] * r, y + p[1] * r]);
    if (!f.front) {
      g.poly(poly).fill({ color: 0x1a2550, alpha: 0.35 * alpha });
      continue;
    }
    g.poly(poly).fill({ color: f.shade > 0.5 ? 0x7f9fe0 : f.shade > 0.2 ? GLASS : 0x2c3f78, alpha: (0.55 + 0.3 * f.shade) * alpha });
    hi.poly(poly).fill({ color: f.shade > 0.55 ? PALE : 0x9ec4ff, alpha: (0.04 + 0.28 * f.shade ** 2 + 0.12 * glow) * alpha });
  }
  // Edges: the near ones bright, the far ones faint.
  const seen = new Set<string>();
  for (const f of FACES)
    for (let e = 0; e < 3; e++) {
      const i = f[e]!;
      const j = f[(e + 1) % 3]!;
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const a = P[i]!;
      const b = P[j]!;
      const near = (a[2] + b[2]) / 2 > -0.1;
      hi.moveTo(x + a[0] * r, y + a[1] * r)
        .lineTo(x + b[0] * r, y + b[1] * r)
        .stroke({ width: Math.max(1, r * (near ? 0.05 : 0.025)), color: near ? WHITE : 0x8fb0ff, alpha: (near ? 0.75 : 0.25) * alpha * (0.7 + 0.3 * glow) });
    }
  // The energy inside: three colours swirling, brighter as it charges.
  for (const p of INSIDE) {
    const a = p.a + t * p.speed;
    const px = Math.cos(a) * Math.sin(p.b) * p.rr * r;
    const py = Math.cos(p.b + t * 0.7) * p.rr * r * 0.9;
    pm.dot(x + px, y + py, r * p.size * 2.4 * (1 + glow), ENERGY[p.c]!, alpha * (0.5 + 0.5 * glow), 1.8, a + Math.PI / 2);
  }
  // A glint sliding over the lit side.
  const gl = (t * 0.6) % 1;
  pm.dot(x - r * 0.45 + gl * r * 0.5, y - r * 0.55 + gl * r * 0.6, r * 0.22, WHITE, alpha * Math.sin(Math.PI * gl) * 0.8, 3, -0.9);
}

/** A relay mirror: a hexagonal plate turning about its upright axis (`turn` 0 = full face), a bright rim, a gleam. */
function drawMirror(g: Graphics, hi: Graphics, pm: Motes, x: number, y: number, r: number, turn: number, t: number, alpha: number, flare: number): void {
  if (alpha <= 0.01 || r < 1) return;
  const squash = Math.max(0.12, Math.abs(Math.cos(turn)));
  const hex = hexCorners(0, 0, r).map(([px, py]) => [x + px * squash, y + py * 0.9] as Pt);
  const back = Math.cos(turn) < 0;
  // The plate: a dark rim, the mirror face (lighter at the top, as if it caught the sky), the edge.
  g.poly(flat(hexCorners(0, 0, r * 1.12).map(([px, py]) => [x + px * squash, y + py * 0.95] as Pt))).fill({ color: STEEL[0], alpha: 0.9 * alpha });
  g.poly(flat(hex)).fill({ color: back ? STEEL[1] : STEEL[2], alpha: 0.95 * alpha });
  g.poly(flat(hexCorners(0, 0, r * 0.62).map(([px, py]) => [x + px * squash, y - r * 0.12 + py * 0.55] as Pt))).fill({ color: 0x8fb4e8, alpha: (back ? 0.1 : 0.32) * alpha });
  hi.poly(flat(hex)).stroke({ width: Math.max(1, r * 0.08), color: flare > 0 ? WHITE : 0xbfe0ff, alpha: (0.55 + 0.45 * flare) * alpha });
  hi.poly(flat(hex)).fill({ color: PALE, alpha: 0.5 * flare * alpha });
  // Particles running round its rim.
  for (let i = 0; i < 12; i++) {
    const u = ((i / 12 + t * 0.45) % 1) * 6;
    const e = Math.floor(u);
    const f = u - e;
    const a = hex[e % 6]!;
    const c = hex[(e + 1) % 6]!;
    pm.dot(a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, r * 0.16 * (1 + flare), ENERGY[i % 3]!, 0.8 * alpha);
  }
  // A gleam crossing the face as it turns towards the viewer.
  const gl = Math.sin(turn * 2.2 + t * 2) * 0.5 + 0.5;
  if (!back) pm.dot(x + (gl - 0.5) * r * squash * 1.2, y - r * 0.15, r * 0.5, WHITE, alpha * 0.35 * squash, 3.5, -1.1);
}

/**
 * The braided beam from a to c, drawn from share s0 to s1 of the way: a soft glow, a body, a white core, three
 * coloured strands twisting round it (apart in the middle, together at the ends), particles running along it.
 */
function drawBeam(g: Graphics, pm: Motes, a: Pt, c: Pt, s0: number, s1: number, Rs: number, alpha: number, t: number, hot: number, seed: number): void {
  if (alpha <= 0.01 || s1 <= s0) return;
  const dx = c[0] - a[0];
  const dy = c[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L;
  const ny = dx / L;
  const at = (s: number): Pt => [a[0] + dx * s, a[1] + dy * s];
  const [x1, y1] = at(s0);
  const [x2, y2] = at(s1);
  const body = hot > 0 ? PALE : 0xcfe4ff;
  g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: Rs * (0.2 + 0.1 * hot), color: hot > 0 ? GOLD : 0x6f9cff, alpha: 0.07 * alpha });
  g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: Rs * (0.07 + 0.03 * hot), color: body, alpha: 0.2 * alpha });
  g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: Math.max(1, Rs * (0.022 + 0.02 * hot)), color: WHITE, alpha: 0.95 * alpha });
  // The three strands.
  const n = Math.max(10, Math.round(((s1 - s0) * L) / (Rs * 0.07)));
  const waves = L / (Rs * 0.55);
  const amp = Rs * 0.085 * (1 - 0.6 * hot);
  for (let k = 0; k < 3; k++) {
    const ph = (k * 2 * Math.PI) / 3 + t * 9;
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n;
      const o = amp * Math.sin(Math.PI * s) * Math.sin(s * waves * Math.PI * 2 + ph);
      const [px, py] = at(s);
      const x = px + nx * o;
      const y = py + ny * o;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke({ width: Math.max(1, Rs * 0.022), color: ENERGY[k]!, alpha: 0.75 * alpha });
  }
  // Particles running along it, faster than the eye; a few sparkle off it.
  const m = Math.max(6, Math.round(L / (Rs * 0.16)));
  for (let i = 0; i < m; i++) {
    const s = (i / m + t * (1.6 + 0.2 * (seed % 3))) % 1;
    if (s < s0 || s > s1) continue;
    const [px, py] = at(s);
    const o = Math.sin(i * 12.9898 + seed) * Rs * 0.05;
    pm.dot(px + nx * o, py + ny * o, Rs * 0.07, i % 4 === 0 ? WHITE : ENERGY[i % 3]!, 0.85 * alpha, 3.5, Math.atan2(dy, dx));
  }
}

/** Mirror Relay as a Field step (and its still picture). */
export function relayStep(env: KillEnv, k: KillTarget): Step {
  const C = RELAY;
  return closeupStep(env, k, {
    times: { total: C.total, zoomIn: C.zoomIn, back: C.back, breakAt: C.form[1] - 0.05, wreckIn: C.wreckIn, label: C.label, count: C.count, stillAt: C.count + 0.45 },
    size: 0.14,
    hole: 1.7,
    focus: (wide) => (wide ? [0.42, 0.64] : [0.5, 0.58]),
    title: "POWER NODES",
    accent: GOLD,
    ink: 0xfff4c8,
    inkLine: 0x5a3c00,
    build: (back, front) => {
      const shadow = new Graphics();
      back.addChild(shadow);
      const glowBack = glowSprite(back, 0x6f9cff);
      const beams = new Graphics();
      beams.blendMode = "add";
      back.addChild(beams);
      const solid = new Graphics();
      front.addChild(solid);
      const hi = new Graphics();
      hi.blendMode = "add";
      front.addChild(hi);
      const pm = motes(front, 1300);
      const halo = glowSprite(front, 0xbfd8ff);
      const flash = glowSprite(front, WHITE);
      const streak = glowSprite(front, PALE);
      const mirrorGlows: Sprite[] = Array.from({ length: 4 }, () => glowSprite(back, 0xbfe0ff));
      return { shadow, glowBack, beams, solid, hi, pm, halo, flash, streak, mirrorGlows };
    },
    shake: (t, Rs) => {
      const u = span(t, [C.lock, C.lock + 0.45]);
      const a = u > 0 && u < 1 ? Rs * 0.05 * (1 - u) ** 2 : 0;
      const l = span(t, [C.lance[1], C.lance[1] + 0.25]);
      const c = l > 0 && l < 1 ? Rs * 0.025 * (1 - l) : 0;
      return [a * Math.sin(u * 49) + c * Math.sin(t * 83), a * Math.cos(u * 37) + c * Math.cos(t * 71)];
    },
    tile: (t) => {
      const u = span(t, C.form);
      return { scale: 1 - 0.35 * easeInOut(u), alpha: 1 - u };
    },
    sounds: (crossed) => {
      C.mirrorAt.forEach((at, i) => {
        if (crossed(at)) playRelayMirror(i);
      });
      if (crossed(C.lance[1])) playRelayCharge();
      for (let h = 0; h < 4; h++) if (crossed(hopEnd(h + 1))) playRelayBounce(h);
      if (crossed(C.lock)) playRelayLock();
    },
    draw: (f, b) => {
      const { t, still, Sx, Sy, Rs } = f;
      const shadow = b.shadow.clear();
      const beams = b.beams.clear();
      const solid = b.solid.clear();
      const hi = b.hi.clear();
      b.pm.begin();
      const locked = still || t >= C.lock;
      const fade = still ? 1 : 1 - span(t, [C.back[0] - 0.1, C.back[0] + 0.5]);
      const fold = still ? 0 : easeInOut(span(t, C.fold));
      const lift = still ? 0.55 : crystalLift(t);
      const X: Pt = [Sx, Sy - lift * Rs];
      const formU = still ? 1 : easeOut(span(t, C.form));
      const charge = still ? 1 : span(t, C.charge);
      const bf = still ? 1 : span(t, C.bloom);
      const bloom = locked && bf < 1 ? 1 - bf : 0;
      const sink = still ? 0 : easeInOut(span(t, [C.fold[1] - 0.25, C.back[0] + 0.2]));
      const rC = Rs * 0.36 * formU * (1 + 0.08 * bloom) * (1 - 0.75 * sink);
      const mirrors = [0, 1, 2, 3].map((i) => mirrorAt(i, Sx, Sy, Rs));
      // The beam's stops: crystal, the mirrors in star order, crystal.
      const stops: Pt[] = [X, ...STAR_ORDER.map((i) => mirrors[i]!), X];

      // Act 1: the node's energy gathers into the crystal as the tile lifts.
      if (!still && t > C.form[0] - 0.05 && t < C.form[1] + 0.25)
        for (const p of GATHER) {
          const s0 = C.form[0] + p.d * 0.45;
          const u = span(t, [s0, s0 + 0.4]);
          if (u <= 0 || u >= 1) continue;
          const e = easeInOut(u);
          const a = p.a + p.swirl * e;
          const d = Rs * p.far * (1 - e);
          b.pm.dot(X[0] + Math.cos(a) * d, X[1] + Math.sin(a) * d * 0.8, Rs * p.size * 2, ENERGY[p.c]!, Math.sin(Math.PI * u), 3, a + Math.PI);
        }
      // Its shadow on the board, and a soft blue light under it.
      if (formU > 0.01 && fade > 0.01) {
        shadow.ellipse(Sx, Sy + Rs * 0.1, rC * 1.1, rC * 0.38).fill({ color: 0x000000, alpha: 0.45 * formU * fade * (1 - sink) });
        b.glowBack.visible = true;
        b.glowBack.position.set(Sx, Sy + Rs * 0.05);
        b.glowBack.width = Rs * 2.2;
        b.glowBack.height = Rs * 1.1;
        b.glowBack.alpha = (0.15 + 0.2 * charge) * formU * fade * (1 - sink);
      } else b.glowBack.visible = false;

      // The mirrors: unfolding out of light, turning until the beam strikes them, then facing it; folding away at the end.
      for (let i = 0; i < 4; i++) {
        const [mx0, my0] = mirrors[i]!;
        const born = C.mirrorAt[i]!;
        const up = still ? 1 : easeOut(span(t, [born, born + C.mirrorRise]));
        const g = b.mirrorGlows[i]!;
        if (up <= 0.01 || fade <= 0.01 || fold >= 0.999) {
          g.visible = false;
          continue;
        }
        // Folding: each flies back into the crystal along a curve, as a streak.
        const fu = still ? 0 : easeInOut(span(t, [C.fold[0] + i * 0.05, C.fold[1] - 0.15 + i * 0.05]));
        const mx = mx0 + (X[0] - mx0) * fu;
        const my = my0 + (X[1] - my0) * fu - Math.sin(Math.PI * fu) * Rs * 0.4;
        const hit = mirrorHit(i);
        const struck = still || t >= hit;
        const turn = struck ? 0 : (hit - t) * 3.2 + i;
        const hf = still ? 1 : span(t, [hit, hit + 0.3]);
        const flare = struck && hf < 1 ? 1 - hf : 0;
        const lockFlash = bloom;
        const r = Rs * 0.27 * (0.4 + 0.6 * up) * (1 - fu);
        // Unfolding: a burst of light where it forms.
        if (!still && up < 1) for (let j = 0; j < 14; j++) {
          const a = (j / 14) * Math.PI * 2 + i;
          const d = Rs * 0.45 * (1 - up);
          b.pm.dot(mx + Math.cos(a) * d, my + Math.sin(a) * d, Rs * 0.06, ENERGY[j % 3]!, up, 2.5, a);
        }
        drawMirror(solid, hi, b.pm, mx, my, r, turn, t, up * fade, Math.max(flare, lockFlash));
        g.visible = true;
        g.position.set(mx, my);
        g.width = g.height = Rs * (0.8 + 0.9 * flare + 0.5 * lockFlash) * (1 - fu);
        g.alpha = (0.15 + 0.4 * flare + 0.25 * lockFlash) * up * fade;
        g.tint = flare > 0 || lockFlash > 0 ? PALE : 0xbfe0ff;
        if (fu > 0 && fu < 1)
          for (let j = 1; j <= 10; j++) {
            const v = Math.max(0, fu - j * 0.04);
            const tx = mx0 + (X[0] - mx0) * v;
            const ty = my0 + (X[1] - my0) * v - Math.sin(Math.PI * v) * Rs * 0.4;
            b.pm.dot(tx, ty, Rs * 0.08 * (1 - j / 12), j < 3 ? WHITE : ENERGY[(i + j) % 3]!, 0.85 * (1 - j / 11), 2);
          }
        // Sparks thrown off as the beam strikes it.
        if (flare > 0 && !still)
          for (const p of SPRAY) {
            const a = Math.atan2(my - X[1], mx - X[0]) + p.a;
            const d = Rs * p.far * easeOut(hf);
            b.pm.dot(mx + Math.cos(a) * d, my + Math.sin(a) * d, Rs * p.size * 2, PALE, flare, 3, a);
          }
      }

      // Act 2: the lance from orbit into the crystal.
      const lu = still ? 1 : span(t, C.lance);
      const lanceOff = still ? 1 : span(t, [C.lance[1], C.lance[1] + 0.35]);
      if (!still && lu > 0 && lanceOff < 1) {
        const top = -Rs;
        const yEnd = top + (X[1] - rC - top) * easeOut(lu);
        const al = 1 - lanceOff;
        beams.moveTo(X[0], top).lineTo(X[0], yEnd).stroke({ width: Rs * 0.5 * (1 - 0.5 * lanceOff), color: 0x6f9cff, alpha: 0.12 * al });
        beams.moveTo(X[0], top).lineTo(X[0], yEnd).stroke({ width: Rs * 0.16, color: PALE, alpha: 0.35 * al });
        beams.moveTo(X[0], top).lineTo(X[0], yEnd).stroke({ width: Math.max(1.5, Rs * 0.04), color: WHITE, alpha: al });
        for (const p of LANCE) {
          const u = (p.off + t * p.speed) % 1;
          const y = top + (yEnd - top) * u;
          b.pm.dot(X[0] + p.x * Rs * (1 + lanceOff * 3), y, Rs * p.size * 2, u > 0.8 ? WHITE : 0xbfd8ff, al * 0.9, 5, Math.PI / 2);
        }
        b.pm.dot(X[0], yEnd, Rs * 0.5, WHITE, al * (lu < 1 ? 0.9 : 0.5), 1.2);
      }
      // The strike: a flash, a ring of particles round the crystal.
      const su = still ? 1 : span(t, [C.lance[1], C.lance[1] + 0.5]);
      if (!still && su > 0 && su < 1) {
        const rr = Rs * (0.4 + 1.6 * easeOut(su));
        for (let j = 0; j < 56; j++) {
          const a = (j / 56) * Math.PI * 2;
          b.pm.dot(X[0] + Math.cos(a) * rr, X[1] + Math.sin(a) * rr * 0.55, Rs * 0.08, j % 2 ? 0xbfd8ff : WHITE, 0.85 * (1 - su), 2.4, a + Math.PI / 2);
        }
      }

      // The crystal itself, and its halo (bright as it charges, blooming at the lock).
      if (formU > 0.01 && fade > 0.01) {
        const glow = Math.min(1, (t >= C.lance[1] || still ? 0.35 + 0.65 * charge : 0) + bloom);
        drawCrystal(solid, hi, b.pm, X[0], X[1], rC, t, formU * fade, glow);
        b.halo.visible = true;
        b.halo.position.set(X[0], X[1]);
        b.halo.width = b.halo.height = rC * (2.6 + 1.2 * glow + 2 * bloom) * (1 + 0.05 * Math.sin(t * 14));
        b.halo.alpha = (0.14 + 0.2 * glow + 0.25 * bloom) * formU * fade;
        b.halo.tint = bloom > 0 || locked ? PALE : 0xbfd8ff;
      } else b.halo.visible = false;

      // Act 3: the relay. Each hop drawn from its start; all of it stays lit until the mirrors fold.
      const beamFade = (still ? 1 : 1 - span(t, [C.fold[0], C.fold[0] + 0.3])) * fade;
      for (let h = 0; h < 5; h++) {
        const t0 = hopEnd(h);
        const u = still ? 1 : span(t, [t0, t0 + C.hop]);
        if (u <= 0) continue;
        drawBeam(beams, b.pm, stops[h]!, stops[h + 1]!, 0, easeInOut(u), Rs, beamFade * (locked ? 1 : 0.85), t, bloom, h);
        // The head: a bright point racing ahead.
        if (!still && u < 1) {
          const [ax, ay] = stops[h]!;
          const [cx, cy] = stops[h + 1]!;
          const e = easeInOut(u);
          b.pm.dot(ax + (cx - ax) * e, ay + (cy - ay) * e, Rs * 0.4, WHITE, 0.95, 1.6, Math.atan2(cy - ay, cx - ax));
        }
      }

      // Act 4: the bloom: a flash, a starburst, a long flat streak, particles thrown out.
      const fl = still ? 1 : span(t, [C.lock, C.lock + 0.45]);
      b.flash.visible = !still && fl > 0 && fl < 1;
      b.flash.position.set(X[0], X[1]);
      b.flash.width = b.flash.height = Rs * (1 + 3.4 * easeOut(fl));
      b.flash.alpha = 0.75 * (1 - fl) ** 2;
      b.streak.visible = !still && bloom > 0.01;
      if (b.streak.visible) {
        b.streak.position.set(X[0], X[1]);
        b.streak.width = Rs * (3 + 9 * easeOut(bf));
        b.streak.height = Rs * 0.22 * (1 - bf);
        b.streak.alpha = 0.8 * bloom;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
          const len = Rs * (i % 2 ? 0.9 : 1.6) * (0.5 + easeOut(bf));
          b.pm.dot(X[0] + Math.cos(a) * len * 0.5, X[1] + Math.sin(a) * len * 0.5, len * 0.12, i % 2 ? GOLD : WHITE, bloom, 8, a);
        }
      }
      if (!still && locked && bf < 1)
        for (const p of BURST) {
          const d = Rs * (0.3 + p.far * easeOut(bf));
          b.pm.dot(X[0] + Math.cos(p.a) * d, X[1] + Math.sin(p.a) * d * 0.85, Rs * p.size * 2, p.c === 3 ? WHITE : ENERGY[p.c]!, 1 - bf, 3, p.a);
        }
      // The ring of three colours over the whole Field; each sector's edge catches it.
      const ru = still ? 0 : span(t, C.ring);
      if (ru > 0 && ru < 1) {
        const far = Math.max(Math.hypot(Sx, Sy), Math.hypot(f.w - Sx, Sy), Math.hypot(Sx, f.h - Sy), Math.hypot(f.w - Sx, f.h - Sy)) + Rs;
        const rr = Rs * 0.6 + (far - Rs * 0.6) * easeOut(ru);
        for (let c = 0; c < 3; c++)
          for (const p of RING) {
            const rj = rr * (1 + p.j) + c * Rs * 0.09;
            b.pm.dot(Sx + Math.cos(p.a) * rj, Sy + Math.sin(p.a) * rj, Rs * p.size * 2.2, ENERGY[c]!, 0.75 * (1 - ru), 3, p.a + Math.PI / 2);
          }
        for (const [, x0, y0] of env.centres?.() ?? []) {
          const x = Sx + (x0 - f.cx) * f.z;
          const y = Sy + (y0 - f.cy) * f.z;
          const d = Math.hypot(x - Sx, y - Sy);
          const hit = 1 - Math.min(1, Math.abs(d - rr) / (Rs * 0.9));
          if (hit <= 0.02 || d < Rs * 0.5) continue;
          const hex = flat(hexCorners(x, y, f.R * f.z * 0.98));
          beams.poly(hex).stroke({ width: Math.max(2, Rs * 0.1), color: GOLD, alpha: 0.18 * hit * (1 - ru) });
          beams.poly(hex).stroke({ width: Math.max(1, Rs * 0.03), color: ENERGY[Math.floor(d / Rs) % 3]!, alpha: 0.8 * hit * (1 - ru) });
        }
      }

      // The gold glint it leaves in the sector, and the still picture's rim.
      const glint = still ? 1 : span(t, [C.fold[1] - 0.1, C.fold[1] + 0.2]) * fade;
      if (glint > 0.01) {
        beams.poly(flat(hexCorners(Sx, Sy, Rs * 1.0))).stroke({ width: Math.max(2, Rs * 0.09), color: GOLD, alpha: 0.2 * glint });
        beams.poly(flat(hexCorners(Sx, Sy, Rs * 1.0))).stroke({ width: Math.max(1, Rs * 0.025), color: PALE, alpha: 0.75 * glint });
      }
      b.pm.end();
    },
  });
}
