/**
 * Hardlight Pyramid (`salvagePyramid`, designer 2026-12-06: "... and another animation when 3rd sector is
 * cleared. Be ambitious."), a fourth piece for the third Cleared sector, in the pool with Sector Lock, Claim
 * Markers and Terrain Survey, one picked at random per mission (I19). Drawn on the Field in the close-up every
 * kill shares (closeup.ts), zoomed less so the other two Cleared sectors show. Screen only: nothing here is a
 * rule. About 5.4 s:
 *
 * 1. A pylon rises out of each Cleared sector, the new one first (playPyramidPylon): a three-sided obelisk of
 *    dark gunmetal lit from the upper left, an emissive seam climbing its edge, its sector's outline glowing
 *    under it, dust thrown off; a light kindles at its tip.
 * 2. Beams of particles link the three tips into a triangle, one by one (playPyramidLink); then from each tip a
 *    beam climbs to a point of light rising high over the middle of the three (playPyramidRise).
 * 3. The faces fill with hard light from the base up: each face shaded by where it looks, a lattice of light
 *    cells twinkling on it, scan lines climbing it; particles spiral into the apex.
 * 4. The pyramid locks (playPyramidLock): the faces flash, "CLEARED · 2 / 3" turns to "3 / 3", the apex
 *    flares and fires a ray up off the page, a ring of light runs over the whole Field from the middle, every
 *    sector's edge catching it. The pyramid folds down flat into a gold triangle joining the three sectors,
 *    the pylons sink, the zoom eases back.
 *
 * Energy is drawn with particles (designer 2026-11-20); layered and soft, no bare lines (2026-12-01). The
 * same for every Company (I25).
 */

import { Graphics } from "pixi.js";
import type { Step } from "../anim.js";
import { easeInOut, easeOut } from "../anim.js";
import { playPyramidLink, playPyramidLock, playPyramidPylon, playPyramidRise } from "../briefing/soundHooks.js";
import { type KillEnv, type KillTarget, type Motes, closeupStep, flat, glowSprite, hexCorners, motes, seq } from "./closeup.js";
import { othersOnScreen } from "./salvageFx.js";
import { PYRAMID, span } from "./timeline.js";

const WHITE = 0xffffff;
/** Hard light: a cold cyan, gold at the lock. */
const HL = 0x7fe9ff;
const HL_DEEP = 0x2a8cff;
const GOLD = 0xffd54a;
const METAL = [0x10151f, 0x1d2737, 0x34465f] as const;

type Pt = [number, number];

/**
 * The base: the new Cleared sector first, then the others (at most three in all). With fewer than three on
 * screen (never in a real Salvage mission, which needs three), the missing corners stand round the sector.
 */
export function baseOf(S: Pt, others: readonly Pt[], Rs: number): Pt[] {
  const pts: Pt[] = [S, ...others.slice(0, 2)];
  for (let i = pts.length; i < 3; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3 + Math.PI / 3;
    pts.push([S[0] + Math.cos(a) * Rs * 2.2, S[1] + Math.sin(a) * Rs * 2.2]);
  }
  return pts;
}
/** The pyramid's apex height over the board (pixels), from the base's size: never squat, never off the top. */
export function apexHeight(base: readonly Pt[], Rs: number): number {
  const cx = (base[0]![0] + base[1]![0] + base[2]![0]) / 3;
  const cy = (base[0]![1] + base[1]![1] + base[2]![1]) / 3;
  const size = base.reduce((s, p) => s + Math.hypot(p[0] - cx, p[1] - cy), 0) / 3;
  return Math.max(Rs * 2.6, Math.min(Rs * 4.2, size * 1.3));
}
/** When pylon i (0 the new sector) has risen; when beam i leaves tip i for tip i + 1. */
export const pylonUp = (i: number) => PYRAMID.pylonAt[i]! + PYRAMID.pylonRise;
export const linkAt = (i: number) => PYRAMID.links[0] + i * PYRAMID.linkStep;
/** How far the pyramid stands (0 flat to 1 full): it rises with the apex and folds down at the end. */
export function standAt(t: number): number {
  return easeOut(span(t, PYRAMID.apex)) * (1 - easeInOut(span(t, PYRAMID.fold)));
}

const DUST = (() => {
  const r = seq(3881);
  return Array.from({ length: 30 }, () => ({ a: r() * Math.PI * 2, far: 0.5 + r() * 0.9, rise: r(), size: 0.04 + r() * 0.05 }));
})();
const SEAM = (() => {
  const r = seq(7307);
  return Array.from({ length: 10 }, () => ({ off: r(), speed: 0.8 + r() * 0.8, size: 0.04 + r() * 0.03 }));
})();
const SPIRAL = (() => {
  const r = seq(5639);
  return Array.from({ length: 90 }, (_, i) => ({ a: r() * Math.PI * 2, d: r() * 0.6, far: 0.8 + r() * 1.4, c: i % 3, size: 0.03 + r() * 0.05 }));
})();
const RAY = (() => {
  const r = seq(2027);
  return Array.from({ length: 60 }, () => ({ off: r(), x: (r() - 0.5) * 0.3, speed: 1.6 + r() * 1.6, size: 0.035 + r() * 0.05 }));
})();
const RING = (() => {
  const r = seq(6151);
  return Array.from({ length: 160 }, (_, i) => ({ a: (i / 160) * Math.PI * 2 + r() * 0.03, j: (r() - 0.5) * 0.07, size: 0.035 + r() * 0.05 }));
})();
/** Cells on each face: barycentric places (u along the base, v up towards the apex). */
const CELLS = (() => {
  const out: { u: number; v: number; tw: number }[] = [];
  const r = seq(4243);
  const rows = 7;
  for (let j = 0; j < rows; j++) {
    const v = (j + 0.5) / rows;
    const n = rows - j;
    for (let i = 0; i < n; i++) out.push({ u: (i + 0.5) / n, v, tw: r() * Math.PI * 2 });
  }
  return out;
})();

const lerp = (a: Pt, b: Pt, s: number): Pt => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];

/** A pylon at the foot (x, y), h high: a three-sided obelisk lit from the upper left, its seam and tip lit. */
function drawPylon(g: Graphics, hi: Graphics, pm: Motes, x: number, y: number, Rs: number, h: number, t: number, alpha: number, lit: number, gold: number): Pt {
  const w = Rs * 0.2;
  const tw = Rs * 0.06;
  const top = y - h;
  if (h > 1 && alpha > 0.01) {
    // Left face (in shade), right face (lit), a thin front face between them.
    g.poly([x - w, y, x - w * 0.15, y + w * 0.35, x - tw * 0.2, top + tw * 0.4, x - tw, top]).fill({ color: METAL[0], alpha });
    g.poly([x + w * 0.15, y + w * 0.35, x + w, y, x + tw, top, x + tw * 0.2, top + tw * 0.4]).fill({ color: METAL[2], alpha });
    g.poly([x - w * 0.15, y + w * 0.35, x + w * 0.15, y + w * 0.35, x + tw * 0.2, top + tw * 0.4, x - tw * 0.2, top + tw * 0.4]).fill({ color: METAL[1], alpha });
    // Panel bands across it.
    for (let k = 1; k < 4; k++) {
      const s = k / 4;
      const yy = y + (top - y) * s;
      const ww = w + (tw - w) * s;
      g.moveTo(x - ww, yy).lineTo(x + ww, yy).stroke({ width: Math.max(1, Rs * 0.012), color: 0x000000, alpha: 0.5 * alpha });
    }
    // The rim light on the right edge and the seam up the front edge.
    const col = gold > 0 ? GOLD : HL;
    hi.moveTo(x + w, y).lineTo(x + tw, top).stroke({ width: Math.max(1, Rs * 0.02), color: 0xbfe6ff, alpha: 0.5 * alpha });
    hi.moveTo(x, y + w * 0.35).lineTo(x, top + tw * 0.4).stroke({ width: Math.max(2, Rs * 0.07), color: col, alpha: 0.18 * alpha * lit });
    hi.moveTo(x, y + w * 0.35).lineTo(x, top + tw * 0.4).stroke({ width: Math.max(1, Rs * 0.02), color: WHITE, alpha: 0.7 * alpha * lit });
    for (const p of SEAM) {
      const u = (p.off + t * p.speed) % 1;
      pm.dot(x, y + (top - y) * u, Rs * p.size * 2, u > 0.85 ? WHITE : col, alpha * lit, 3, -Math.PI / 2);
    }
  }
  return [x, top];
}

/** A beam of hard light from a to b (drawn to share s of the way): glow, body, core, particles riding it. */
function drawBeam(g: Graphics, pm: Motes, a: Pt, b: Pt, s: number, Rs: number, alpha: number, t: number, col: number, seed: number): void {
  if (alpha <= 0.01 || s <= 0) return;
  const e = lerp(a, b, s);
  g.moveTo(a[0], a[1]).lineTo(e[0], e[1]).stroke({ width: Rs * 0.2, color: HL_DEEP, alpha: 0.1 * alpha });
  g.moveTo(a[0], a[1]).lineTo(e[0], e[1]).stroke({ width: Rs * 0.07, color: col, alpha: 0.35 * alpha });
  g.moveTo(a[0], a[1]).lineTo(e[0], e[1]).stroke({ width: Math.max(1, Rs * 0.02), color: WHITE, alpha: 0.9 * alpha });
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(6, Math.round(L / (Rs * 0.18)));
  const dir = Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (let i = 0; i < n; i++) {
    const u = (i / n + t * 1.3 + seed * 0.17) % 1;
    if (u > s) continue;
    const [px, py] = lerp(a, b, u);
    pm.dot(px, py, Rs * 0.07, i % 3 === 0 ? WHITE : col, 0.85 * alpha, 3.2, dir);
  }
  if (s < 1) pm.dot(e[0], e[1], Rs * 0.35, WHITE, alpha, 1.5, dir);
}

/** Hardlight Pyramid as a Field step (and its still picture). */
export function pyramidStep(env: KillEnv, k: KillTarget): Step {
  const P = PYRAMID;
  return closeupStep(env, k, {
    times: { total: P.total, zoomIn: P.zoomIn, back: P.back, breakAt: P.wreckIn[0], wreckIn: P.wreckIn, label: P.label, count: P.count, stillAt: P.count + 0.35 },
    title: "CLEARED",
    accent: HL,
    ink: 0xeafcff,
    inkLine: 0x0b3442,
    size: 0.12,
    hole: 1.6,
    focus: (wide) => (wide ? [0.42, 0.6] : [0.5, 0.5]),
    dark: () => 0.6,
    build: (back, front) => {
      const ground = new Graphics();
      ground.blendMode = "add";
      back.addChild(ground);
      const solid = new Graphics();
      front.addChild(solid);
      const faces = new Graphics();
      faces.blendMode = "add";
      front.addChild(faces);
      const hi = new Graphics();
      hi.blendMode = "add";
      front.addChild(hi);
      const pm = motes(front, 1200);
      const tips = [0, 1, 2].map(() => glowSprite(front, HL));
      const apex = glowSprite(front, 0xdffaff);
      const flash = glowSprite(front, WHITE);
      return { ground, solid, faces, hi, pm, tips, apex, flash };
    },
    shake: (t, Rs) => {
      const u = span(t, [P.lock, P.lock + 0.4]);
      const a = u > 0 && u < 1 ? Rs * 0.05 * (1 - u) ** 2 : 0;
      let b = 0;
      for (const at of P.pylonAt) {
        const v = span(t, [at, at + 0.25]);
        if (v > 0 && v < 1) b = Math.max(b, Rs * 0.012 * (1 - v));
      }
      return [a * Math.sin(u * 45) + b * Math.sin(t * 95), a * Math.cos(u * 33) + b * Math.cos(t * 81)];
    },
    tile: () => ({ scale: 1, alpha: 1 }),
    sounds: (crossed) => {
      P.pylonAt.forEach((at, i) => {
        if (crossed(at)) playPyramidPylon(i);
      });
      for (let i = 0; i < 3; i++) if (crossed(linkAt(i))) playPyramidLink(i);
      if (crossed(P.apex[0])) playPyramidRise();
      if (crossed(P.lock)) playPyramidLock();
    },
    draw: (f, b) => {
      const { t, still, Sx, Sy, Rs } = f;
      const ground = b.ground.clear();
      const solid = b.solid.clear();
      const faces = b.faces.clear();
      const hi = b.hi.clear();
      b.pm.begin();
      const fade = still ? 1 : 1 - span(t, [P.back[0] - 0.1, P.back[0] + 0.5]);
      const locked = still || t >= P.lock;
      const lf = still ? 1 : span(t, [P.lock, P.lock + 0.5]);
      const lockFlash = locked && lf < 1 ? 1 - lf : 0;
      const gold = locked ? 1 : 0;
      const base = baseOf([Sx, Sy], othersOnScreen(env, k, f), Rs);
      const C: Pt = [(base[0]![0] + base[1]![0] + base[2]![0]) / 3, (base[0]![1] + base[1]![1] + base[2]![1]) / 3];
      const H = Math.max(Rs * 1.2, Math.min(apexHeight(base, Rs), C[1] - Rs * 0.7));
      const stand = still ? 1 : standAt(t);
      const folded = still ? 0 : easeInOut(span(t, P.fold));
      const sink = still ? 0 : easeInOut(span(t, [P.fold[1] - 0.2, P.back[0] + 0.2]));

      // Act 1: the pylons rise, each sector's outline glowing under it, dust thrown off.
      const tips: Pt[] = [];
      for (let i = 0; i < 3; i++) {
        const [x, y] = base[i]!;
        const up = still ? 1 : easeOut(span(t, [P.pylonAt[i]!, pylonUp(i)]));
        const hp = Rs * 1.0 * up * (1 - 0.85 * sink);
        const lit = still ? 1 : span(t, [pylonUp(i) - 0.1, pylonUp(i) + 0.2]);
        // The sector under it glows (gold once locked).
        if (up > 0.01 && fade > 0.01) {
          const hex = flat(hexCorners(x, y, f.R * f.z * 0.98));
          ground.poly(hex).stroke({ width: Math.max(2, Rs * 0.12), color: gold ? GOLD : HL_DEEP, alpha: 0.18 * up * fade });
          ground.poly(hex).stroke({ width: Math.max(1, Rs * 0.03), color: gold ? GOLD : HL, alpha: (0.55 + 0.4 * lockFlash) * up * fade });
          ground.poly(hex).fill({ color: gold ? GOLD : HL, alpha: (0.05 + 0.15 * lockFlash) * up * fade });
        }
        if (!still && up > 0 && up < 1)
          for (const p of DUST) {
            const d = Rs * p.far * easeOut(up);
            b.pm.dot(x + Math.cos(p.a) * d, y + Math.sin(p.a) * d * 0.6 - p.rise * Rs * 0.3 * up, Rs * p.size * 2, 0xb8c6d8, 0.7 * (1 - up), 1.5, p.a);
          }
        const tip = drawPylon(solid, hi, b.pm, x, y, Rs, hp, t, up * fade, lit, gold);
        tips.push(tip);
        const g = b.tips[i]!;
        g.visible = lit > 0.01 && fade > 0.01 && hp > 2;
        g.position.set(tip[0], tip[1]);
        g.width = g.height = Rs * (0.5 + 0.25 * Math.sin(t * 9 + i) + 0.9 * lockFlash);
        g.alpha = lit * fade;
        g.tint = gold ? GOLD : HL;
      }

      // Act 2: beams link the tips, one by one.
      const beamFade = fade * (1 - sink) * (1 - folded);
      for (let i = 0; i < 3; i++) {
        const u = still ? 1 : easeInOut(span(t, [linkAt(i), linkAt(i) + P.linkTravel]));
        drawBeam(hi, b.pm, tips[i]!, tips[(i + 1) % 3]!, u, Rs, beamFade, t, gold ? GOLD : HL, i);
      }
      // ...then climb to the apex, which rises over the middle.
      const apex: Pt = [C[0], C[1] - H * stand];
      const climb = still ? 1 : easeInOut(span(t, P.apex));
      if (climb > 0 && stand > 0.01)
        for (let i = 0; i < 3; i++) drawBeam(hi, b.pm, tips[i]!, apex, climb, Rs, beamFade, t, gold ? GOLD : HL, i + 3);

      // Act 3: the faces fill with hard light from the base up.
      const fill = still ? 1 : easeOut(span(t, P.faces));
      if (fill > 0 && stand > 0.01 && fade > 0.01) {
        for (let i = 0; i < 3; i++) {
          const a = tips[i]!;
          const c = tips[(i + 1) % 3]!;
          // Shade by where the face looks: its outward side against light from the upper left.
          const mx = (a[0] + c[0]) / 2 - C[0];
          const my = (a[1] + c[1]) / 2 - C[1];
          const ml = Math.hypot(mx, my) || 1;
          const shade = 0.35 + 0.65 * Math.max(0, (-0.6 * mx - 0.8 * my) / ml);
          const top1 = lerp(a, apex, fill);
          const top2 = lerp(c, apex, fill);
          const al = fade * (1 - 0.4 * folded) * stand;
          faces.poly([a[0], a[1], c[0], c[1], top2[0], top2[1], top1[0], top1[1]]).fill({ color: gold ? GOLD : HL_DEEP, alpha: (0.07 + 0.12 * shade + 0.35 * lockFlash) * al });
          faces.poly([a[0], a[1], c[0], c[1], top2[0], top2[1], top1[0], top1[1]]).fill({ color: HL, alpha: 0.06 * shade * al });
          // The filling front: a bright line climbing.
          if (!still && fill < 1) {
            hi.moveTo(top1[0], top1[1]).lineTo(top2[0], top2[1]).stroke({ width: Math.max(2, Rs * 0.08), color: HL, alpha: 0.25 * al });
            hi.moveTo(top1[0], top1[1]).lineTo(top2[0], top2[1]).stroke({ width: Math.max(1, Rs * 0.02), color: WHITE, alpha: 0.8 * al });
          }
          // Scan lines climbing the filled part.
          for (let s = 0; s < 3; s++) {
            const v = ((t * 0.55 + s / 3 + i * 0.11) % 1) * fill;
            const p1 = lerp(a, apex, v);
            const p2 = lerp(c, apex, v);
            hi.moveTo(p1[0], p1[1]).lineTo(p2[0], p2[1]).stroke({ width: Math.max(1, Rs * 0.015), color: gold ? GOLD : HL, alpha: 0.35 * al * Math.sin(Math.PI * (v / Math.max(fill, 0.01))) });
          }
          // A lattice of light cells, twinkling.
          for (const cell of CELLS) {
            if (cell.v > fill) continue;
            const left = lerp(a, apex, cell.v);
            const right = lerp(c, apex, cell.v);
            const [px, py] = lerp(left, right, cell.u);
            const tw = 0.4 + 0.6 * Math.max(0, Math.sin(t * 5 + cell.tw));
            b.pm.dot(px, py, Rs * 0.07 * (1 + lockFlash), lockFlash > 0 ? WHITE : gold ? GOLD : HL, al * tw * 0.7);
          }
        }
      }

      // The apex: particles spiral in while the faces fill; it flares at the lock and fires a ray up off the page.
      const ap = still ? 1 : span(t, [P.apex[0], P.lock]);
      b.apex.visible = ap > 0.01 && stand > 0.01 && fade > 0.01;
      if (b.apex.visible) {
        b.apex.position.set(apex[0], apex[1]);
        b.apex.width = b.apex.height = Rs * (0.4 + 0.6 * ap + 2.2 * lockFlash) * (1 + 0.08 * Math.sin(t * 17));
        b.apex.alpha = fade * stand;
        b.apex.tint = gold ? 0xfff2c8 : 0xdffaff;
        // A cross of light through it.
        const L = Rs * (0.4 + 0.5 * ap + 1.4 * lockFlash) * stand;
        b.pm.dot(apex[0], apex[1], L * 0.25, WHITE, fade * stand, 8, 0);
        b.pm.dot(apex[0], apex[1], L * 0.18, WHITE, fade * stand * 0.8, 8, Math.PI / 2);
      }
      if (!still && t > P.apex[0] && t < P.lock)
        for (const p of SPIRAL) {
          const s0 = P.apex[0] + p.d * (P.lock - P.apex[0] - 0.4);
          const u = span(t, [s0, s0 + 0.4]);
          if (u <= 0 || u >= 1) continue;
          const e = easeInOut(u);
          const a = p.a + 3 * e;
          const d = Rs * p.far * (1 - e);
          b.pm.dot(apex[0] + Math.cos(a) * d, apex[1] + Math.sin(a) * d * 0.6, Rs * p.size * 2, p.c === 0 ? WHITE : HL, Math.sin(Math.PI * u), 3, a + Math.PI / 2);
        }
      const fu = still ? 1 : span(t, P.flare);
      if (!still && locked && fu < 1) {
        const al = (1 - fu) * stand;
        hi.moveTo(apex[0], apex[1]).lineTo(apex[0], -Rs).stroke({ width: Rs * 0.5 * (1 - fu), color: HL_DEEP, alpha: 0.15 * al });
        hi.moveTo(apex[0], apex[1]).lineTo(apex[0], -Rs).stroke({ width: Rs * 0.14, color: 0xfff2c8, alpha: 0.4 * al });
        hi.moveTo(apex[0], apex[1]).lineTo(apex[0], -Rs).stroke({ width: Math.max(1.5, Rs * 0.035), color: WHITE, alpha: al });
        for (const p of RAY) {
          const u = (p.off + t * p.speed) % 1;
          b.pm.dot(apex[0] + p.x * Rs, apex[1] + (-Rs - apex[1]) * u, Rs * p.size * 2, u < 0.2 ? WHITE : GOLD, al * 0.9, 5, -Math.PI / 2);
        }
      }
      const fl = still ? 1 : span(t, [P.lock, P.lock + 0.4]);
      b.flash.visible = !still && fl > 0 && fl < 1;
      b.flash.position.set(apex[0], apex[1]);
      b.flash.width = b.flash.height = Rs * (1.5 + 5 * easeOut(fl));
      b.flash.alpha = (1 - fl) ** 1.5;

      // The ring from the middle over the whole Field; every sector's edge catches it.
      const ru = still ? 0 : span(t, P.ring);
      if (ru > 0 && ru < 1) {
        const far = Math.max(Math.hypot(C[0], C[1]), Math.hypot(f.w - C[0], C[1]), Math.hypot(C[0], f.h - C[1]), Math.hypot(f.w - C[0], f.h - C[1])) + Rs;
        const rr = Rs * 0.5 + (far - Rs * 0.5) * easeOut(ru);
        for (const p of RING) {
          const rj = rr * (1 + p.j);
          b.pm.dot(C[0] + Math.cos(p.a) * rj, C[1] + Math.sin(p.a) * rj, Rs * p.size * 2.3, p.j > 0.02 ? GOLD : HL, 0.85 * (1 - ru), 3, p.a + Math.PI / 2);
        }
        for (const [, x0, y0] of env.centres?.() ?? []) {
          const x = Sx + (x0 - f.cx) * f.z;
          const y = Sy + (y0 - f.cy) * f.z;
          const d = Math.hypot(x - C[0], y - C[1]);
          const hit = 1 - Math.min(1, Math.abs(d - rr) / (Rs * 0.9));
          if (hit <= 0.02) continue;
          const hex = flat(hexCorners(x, y, f.R * f.z * 0.98));
          ground.poly(hex).stroke({ width: Math.max(2, Rs * 0.1), color: HL_DEEP, alpha: 0.2 * hit * (1 - ru) });
          ground.poly(hex).stroke({ width: Math.max(1, Rs * 0.03), color: HL, alpha: 0.8 * hit * (1 - ru) });
        }
      }

      // Folded flat: a gold triangle joining the three sectors, corner ticks, fading with the zoom.
      const tri = still ? 1 : folded * fade;
      if (tri > 0.01) {
        const poly = flat(base);
        ground.poly(poly).fill({ color: GOLD, alpha: 0.06 * tri });
        ground.poly(poly).stroke({ width: Math.max(3, Rs * 0.12), color: GOLD, alpha: 0.15 * tri });
        ground.poly(poly).stroke({ width: Math.max(1, Rs * 0.03), color: 0xfff2c8, alpha: 0.8 * tri });
        for (let i = 0; i < 3; i++) {
          const p = base[i]!;
          for (const q of [base[(i + 1) % 3]!, base[(i + 2) % 3]!]) {
            const e = lerp(p, q, Math.min(0.5, (Rs * 0.6) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1)));
            ground.moveTo(p[0], p[1]).lineTo(e[0], e[1]).stroke({ width: Math.max(2, Rs * 0.06), color: GOLD, alpha: 0.9 * tri });
          }
          b.pm.dot(p[0], p[1], Rs * 0.35, GOLD, 0.6 * tri);
        }
        // Particles running round the triangle.
        if (!still)
          for (let j = 0; j < 36; j++) {
            const s = (j / 36 + t * 0.4) % 1;
            const e = Math.floor(s * 3);
            const [px, py] = lerp(base[e]!, base[(e + 1) % 3]!, s * 3 - e);
            b.pm.dot(px, py, Rs * 0.07, j % 3 ? GOLD : WHITE, 0.85 * tri, 3, 0);
          }
      }
      b.pm.end();
    },
  });
}
