/**
 * The claim beacon of Claim Markers (clearedFx.ts), redrawn after the designer's play-test (2026-12-06:
 * "The markers that are dropped to sectors look way too simplistic, the paper cutout look I want to
 * avoid. Redo the markers. Also improve the particle visual effects (the quality of energy that is
 * coming from them)").
 *
 * A beacon is a lit solid, not a flat shape: a hexagonal prism seen a little from above in three tiers
 * (a heavy housing, a tapered shaft, a collar), each face shaded from dark at its foot (ambient
 * occlusion) to lighter at its head, lit from the upper right with a soft rim light, top caps catching the
 * light, panel seams in the metal. Its energy is layered and made of particles: a glowing slot up the
 * shaft with sparks climbing it, amber strobes on the housing, and on top a core of energy cradled by
 * three blades, with a halo, a turning corona and motes orbiting it. Three jointed legs fold out and bite
 * into the ground, each foot lit where it lands.
 *
 * The energy that leaves the beacons (the arches between them, the hologram cone, the impact and the lock)
 * is drawn here too, with particles in layers: a soft envelope, two braided filaments, a hot core thread,
 * packets with tails, sparks shed along the way, a comet head. Screen only: nothing here is a rule.
 */

import type { Graphics } from "pixi.js";
import type { Motes } from "./closeup.js";
import { seq } from "./closeup.js";

type Pt = [number, number];
const WHITE = 0xffffff;
/** The beacon's energy: a pale hologram blue, the strobes' warm amber. */
export const HOLO = 0xa8dcff;
export const BEACON = 0xffa040;
const CYAN = 0x5fd4ff;
const DEEP = 0x2a6cff;

/** Gunmetal, per face (shade, front, lit), each from its foot to its head. */
const FACE: readonly (readonly [number, number])[] = [
  [0x0b0f15, 0x1d2531],
  [0x141b25, 0x323e4e],
  [0x222c3a, 0x5a6b80],
];
const CAP = 0x75879d;
/** How much the hexagon is squashed by the view from above. */
const K = 0.36;

/** a to b by s (0-1), as colours. */
export function mix(a: number, b: number, s: number): number {
  const u = Math.max(0, Math.min(1, s));
  const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * u;
  const g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * u;
  const bl = (a & 255) + ((b & 255) - (a & 255)) * u;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

/** The front half of a hexagon of half-width w at (x, y), seen from above: its four corners, left to right. */
const rim = (x: number, y: number, w: number): Pt[] => [
  [x - w, y],
  [x - w * 0.5, y + w * 0.866 * K],
  [x + w * 0.5, y + w * 0.866 * K],
  [x + w, y],
];

/**
 * One tier: a hexagonal prism from (x, yb) half-width wb up to yt half-width wt. Each of its three faces is
 * drawn in strips so its colour runs from its foot to its head (a gradient, not a flat fill); `warm` tints
 * the heads with the core's light; the top cap catches the light.
 */
function prism(g: Graphics, hi: Graphics, x: number, yb: number, wb: number, yt: number, wt: number, alpha: number, warm: number, Rs: number): void {
  const B = rim(x, yb, wb);
  const T = rim(x, yt, wt);
  const strips = 10;
  for (let f = 0; f < 3; f++) {
    const [c0, c1] = FACE[f]!;
    for (let i = 0; i < strips; i++) {
      const s0 = i / strips;
      const s1 = (i + 1) / strips;
      const at = (p: Pt, q: Pt, s: number): Pt => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s];
      const a0 = at(B[f]!, T[f]!, s0);
      const b0 = at(B[f + 1]!, T[f + 1]!, s0);
      const a1 = at(B[f]!, T[f]!, s1);
      const b1 = at(B[f + 1]!, T[f + 1]!, s1);
      const col = mix(mix(c0, c1, (s0 + s1) / 2), 0x4a6a90, warm * s1 * 0.35);
      g.poly([a0[0], a0[1], b0[0], b0[1], b1[0], b1[1], a1[0], a1[1]]).fill({ color: col, alpha });
    }
  }
  // The top cap: the whole hexagon, lighter towards the lit side.
  const cap: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    cap.push(x + Math.cos(a) * wt, yt + Math.sin(a) * wt * K);
  }
  g.poly(cap).fill({ color: mix(0x3a4758, CAP, 0.6 + 0.4 * warm), alpha });
  g.poly([x, yt, x + wt, yt, x + wt * 0.5, yt + wt * 0.866 * K, x - wt * 0.5 + wt * 0.4, yt + wt * 0.866 * K]).fill({ color: CAP, alpha: 0.35 * alpha });
  // Soft rim light down the lit edges (wide and faint, then thin), and a faint edge where the cap meets the faces.
  const w = Math.max(1, Rs * 0.012);
  hi.moveTo(B[3]![0], B[3]![1]).lineTo(T[3]![0], T[3]![1]).stroke({ width: w * 4, color: 0x9fd0ff, alpha: 0.1 * alpha });
  hi.moveTo(B[3]![0], B[3]![1]).lineTo(T[3]![0], T[3]![1]).stroke({ width: w, color: 0xcfe8ff, alpha: 0.45 * alpha });
  hi.moveTo(B[2]![0], B[2]![1]).lineTo(T[2]![0], T[2]![1]).stroke({ width: w, color: 0x9fc0e0, alpha: 0.18 * alpha });
  hi.moveTo(T[0]![0], T[0]![1]);
  for (let i = 1; i < 4; i++) hi.lineTo(T[i]![0], T[i]![1]);
  hi.stroke({ width: w, color: 0xbfdcff, alpha: 0.28 * alpha });
}

/** A jointed leg: a strut of two lit sides (upper lit, lower in shade) from p to q, thickness th. */
function strut(g: Graphics, hi: Graphics, p: Pt, q: Pt, th: number, alpha: number): void {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L;
  const ny = dx / L;
  // The side facing up is lit.
  const up = ny < 0 ? 1 : -1;
  const ox = nx * th * up;
  const oy = ny * th * up;
  g.poly([p[0], p[1], q[0], q[1], q[0] + ox, q[1] + oy, p[0] + ox * 1.2, p[1] + oy * 1.2]).fill({ color: 0x4d5d72, alpha });
  g.poly([p[0], p[1], q[0], q[1], q[0] - ox * 0.8, q[1] - oy * 0.8, p[0] - ox, p[1] - oy]).fill({ color: 0x151c26, alpha });
  hi.moveTo(p[0] + ox * 1.1, p[1] + oy * 1.1).lineTo(q[0] + ox, q[1] + oy).stroke({ width: Math.max(1, th * 0.35), color: 0xbfdcff, alpha: 0.3 * alpha });
}

/** Sparks climbing the slot, motes round the core, the corona's flames. */
const SLOT = (() => {
  const r = seq(3307);
  return Array.from({ length: 16 }, () => ({ off: r(), speed: 0.6 + r() * 0.9, size: 0.025 + r() * 0.03 }));
})();
const ORBIT = (() => {
  const r = seq(7741);
  return Array.from({ length: 22 }, () => ({ a: r() * Math.PI * 2, rr: 0.7 + r() * 0.9, tilt: (r() - 0.5) * 1.4, speed: 1.4 + r() * 2.2, size: 0.03 + r() * 0.04 }));
})();
const CORONA = (() => {
  const r = seq(1907);
  return Array.from({ length: 18 }, (_, i) => ({ a: (i / 18) * Math.PI * 2 + r() * 0.3, len: 0.6 + r() * 0.8, speed: 0.8 + r() * 1.2, off: r() }));
})();

export type BeaconLook = {
  /** Size against a sector's radius (1 for the beacon that falls, smaller for the others). */
  scale: number;
  /** How far it stands out of the ground (0-1): the others rise, telescoping. */
  rise: number;
  /** Legs folded (0) to out and biting the ground (1). */
  legs: number;
  /** Its energy (0 dark, 1 full); `flash` adds a burst of white. */
  power: number;
  flash: number;
  /** Re-entry heat on its housing while it falls (0-1). */
  heat: number;
  alpha: number;
};

/** The core's place over a beacon standing at (x, y) (its foot). */
export function coreOf(x: number, y: number, Rs: number, scale: number, rise = 1): Pt {
  return [x, y - Rs * 0.98 * scale * rise];
}

/** Draws a beacon whose foot is at (x, y). `solid` is the metal (normal blend), `hi` its light (added). */
export function drawBeacon(solid: Graphics, hi: Graphics, pm: Motes, x: number, y: number, Rs: number, t: number, b: BeaconLook): Pt {
  const s = Rs * b.scale;
  const a = b.alpha;
  const core = coreOf(x, y, Rs, b.scale, b.rise);
  if (a <= 0.01 || b.rise <= 0.01) return core;
  const H = s * 0.98 * b.rise;
  const yHouse = y - H * 0.3;
  const yShaft = y - H * 0.76;
  const yCollar = y - H * 0.83;
  const warm = 0.3 + 0.7 * b.power;

  // The legs: the one at the back first, then the two at the sides (all behind the body).
  const hipY = y - H * 0.16;
  const legPts = (side: -1 | 0 | 1): [Pt, Pt, Pt] => {
    const out = b.legs;
    const hip: Pt = [x + (side === 0 ? -s * 0.05 : side * s * 0.24), hipY - (side === 0 ? s * 0.06 : 0)];
    const reach = side === 0 ? 0.22 : 0.62;
    const dir = side === 0 ? -1 : side;
    const foot: Pt = [x + dir * s * reach * (0.25 + 0.75 * out), y + (side === 0 ? -s * 0.26 : -s * 0.06) * out + s * 0.02];
    const folded: Pt = [hip[0] + side * s * 0.04, y - s * 0.02];
    const f: Pt = [folded[0] + (foot[0] - folded[0]) * out, folded[1] + (foot[1] - folded[1]) * out];
    const knee: Pt = [hip[0] + (f[0] - hip[0]) * 0.55 + dir * s * 0.1 * out, Math.min(hip[1], f[1]) - s * (side === 0 ? 0.05 : 0.12) * out];
    return [hip, knee, f];
  };
  const drawLeg = (side: -1 | 0 | 1) => {
    if (b.rise < 0.6) return;
    const [hip, knee, foot] = legPts(side);
    const th = s * 0.045;
    strut(solid, hi, hip, knee, th, a);
    strut(solid, hi, knee, foot, th * 0.8, a);
    // The knee joint: a lit hub with a small amber lamp; the foot pad, lit where it bites.
    solid.circle(knee[0], knee[1], th * 1.1).fill({ color: 0x2a3442, alpha: a });
    solid.circle(knee[0] - th * 0.25, knee[1] - th * 0.3, th * 0.55).fill({ color: 0x6a7d95, alpha: a });
    pm.dot(knee[0], knee[1], s * 0.05, BEACON, a * (0.5 + 0.5 * b.power));
    solid.ellipse(foot[0], foot[1], th * 2, th * 0.8).fill({ color: 0x1a222d, alpha: a });
    solid.ellipse(foot[0], foot[1] - th * 0.25, th * 1.6, th * 0.5).fill({ color: 0x55667c, alpha: a });
    if (b.legs > 0.85) {
      const bite = (b.legs - 0.85) / 0.15;
      pm.dot(foot[0], foot[1] + th * 0.3, s * 0.32, CYAN, a * 0.22 * bite * b.power, 2.6);
      pm.dot(foot[0], foot[1] + th * 0.2, s * 0.1, WHITE, a * 0.5 * bite * b.power, 2.6);
    }
  };
  drawLeg(0);
  drawLeg(-1);
  drawLeg(1);

  // Contact glow and occlusion on the ground under it.
  pm.dot(x, y + s * 0.04, s * 0.5, DEEP, a * 0.18 * b.power * b.legs, 2.8);

  // The three tiers.
  prism(solid, hi, x, y, s * 0.3, yHouse, s * 0.26, a, warm * 0.4, Rs);
  prism(solid, hi, x, yHouse, s * 0.16, yShaft, s * 0.1, a, warm * 0.8, Rs);
  prism(solid, hi, x, yShaft, s * 0.21, yCollar, s * 0.19, a, warm, Rs);

  // Panel seams on the housing's front face (dark, soft) and two window rows on its sides.
  for (let k = 1; k <= 2; k++) {
    const yy = y + (yHouse - y) * (k / 3);
    const ww = s * (0.3 + (0.26 - 0.3) * (k / 3));
    solid.moveTo(x - ww * 0.5, yy + ww * 0.866 * K).lineTo(x + ww * 0.5, yy + ww * 0.866 * K).stroke({ width: Math.max(1, Rs * 0.01), color: 0x05080c, alpha: 0.45 * a });
  }
  for (let k = 0; k < 3; k++) {
    const yy = y + (yHouse - y) * (0.3 + k * 0.2);
    const on = Math.sin(t * 2.3 + k * 1.7) > -0.4 ? 1 : 0.3;
    pm.dot(x - s * 0.21, yy + s * 0.05, s * 0.035, CYAN, a * 0.7 * b.power * on, 2);
    pm.dot(x + s * 0.21, yy + s * 0.05, s * 0.035, CYAN, a * 0.7 * b.power * on, 2);
  }

  // Re-entry heat: the housing's foot glows, a sheath of plasma streams up its sides.
  if (b.heat > 0.01) {
    pm.dot(x, y - s * 0.02, s * 0.75, BEACON, a * 0.45 * b.heat, 1.6);
    pm.dot(x, y - s * 0.04, s * 0.38, 0xffe0b0, a * 0.7 * b.heat, 1.8);
    for (let i = 0; i < 18; i++) {
      const u = (i * 0.137 + t * 2.7) % 1;
      const side = i % 2 ? 1 : -1;
      pm.dot(x + side * s * (0.3 + u * 0.18), y - s * 0.05 - u * H * 1.3, s * (0.12 - u * 0.08), i % 3 ? BEACON : 0xffe0b0, a * b.heat * (1 - u) * 0.9, 0.35, 0);
    }
  }

  // The slot up the shaft: layered glow, a hot thread, sparks climbing it.
  const pw = b.power;
  if (pw > 0.01) {
    const s0: Pt = [x, yHouse + s * 0.16 * 0.866 * K - s * 0.02];
    const s1: Pt = [x, yShaft + s * 0.1 * 0.866 * K + s * 0.02];
    hi.moveTo(s0[0], s0[1]).lineTo(s1[0], s1[1]).stroke({ width: s * 0.12, color: DEEP, alpha: 0.12 * a * pw });
    hi.moveTo(s0[0], s0[1]).lineTo(s1[0], s1[1]).stroke({ width: s * 0.045, color: CYAN, alpha: 0.45 * a * pw });
    hi.moveTo(s0[0], s0[1]).lineTo(s1[0], s1[1]).stroke({ width: Math.max(1, s * 0.014), color: WHITE, alpha: 0.85 * a * pw });
    for (const p of SLOT) {
      const u = (p.off + t * p.speed) % 1;
      pm.dot(x, s0[1] + (s1[1] - s0[1]) * u, s * p.size * 2, u > 0.8 ? WHITE : CYAN, a * pw * Math.sin(Math.PI * u), 3, -Math.PI / 2);
    }
    // The amber strobes on the housing's shoulders, blinking in turn, each with a soft halo.
    for (const side of [-1, 1]) {
      const on = Math.max(0, Math.sin(t * 7 + (side > 0 ? Math.PI : 0)));
      const sx = x + side * s * 0.13;
      const sy = yHouse + s * 0.26 * 0.866 * K;
      pm.dot(sx, sy, s * 0.22 * on, BEACON, a * 0.35 * on);
      pm.dot(sx, sy, s * 0.06, 0xffe2b8, a * (0.4 + 0.6 * on));
    }
  }

  // The three blades cradling the core (back one first), dark metal with a lit edge.
  const [cx, cy] = core;
  const blade = (side: number, front: boolean) => {
    // A fin: wide at the collar, curling in to a point beside the core; two sides (lit outer, shaded inner).
    const bx = x + side * s * 0.15;
    const by = yCollar + (front ? s * 0.05 : -s * 0.01);
    const tipX = x + side * s * 0.19;
    const tipY = cy - s * 0.24;
    const midX = x + side * s * 0.24;
    const midY = (by + tipY) / 2;
    const out = side === 0 ? 1 : side;
    solid.poly([bx - out * s * 0.05, by, midX - out * s * 0.035, midY, tipX, tipY, midX, midY - s * 0.02, bx + out * s * 0.035, by]).fill({ color: front ? 0x3f4e62 : 0x1a222d, alpha: a });
    solid.poly([bx - out * s * 0.05, by, midX - out * s * 0.035, midY, tipX, tipY, midX - out * s * 0.012, midY + s * 0.01, bx - out * s * 0.01, by]).fill({ color: front ? 0x1c2430 : 0x10151c, alpha: a });
    hi.moveTo(bx + out * s * 0.035, by).lineTo(midX, midY - s * 0.02).lineTo(tipX, tipY).stroke({ width: Math.max(1, Rs * 0.012), color: mix(0x9fc8ff, 0xffffff, pw), alpha: (0.2 + 0.35 * pw) * a });
    pm.dot(tipX, tipY, s * 0.06, CYAN, a * pw * 0.8);
  };
  blade(0, false);

  // The core: halo, corona, a white-hot heart, motes orbiting in tilted rings.
  const glow = pw * (1 + b.flash * 1.5);
  if (glow > 0.01) {
    pm.dot(cx, cy, s * 1.1 * (0.8 + 0.2 * Math.sin(t * 5)), DEEP, a * 0.16 * glow);
    pm.dot(cx, cy, s * 0.55, CYAN, a * 0.35 * glow);
    for (const c of CORONA) {
      const u = (c.off + t * c.speed) % 1;
      const len = s * 0.22 * c.len * (0.6 + 0.4 * Math.sin(Math.PI * u));
      const ang = c.a + t * 0.6;
      pm.dot(cx + Math.cos(ang) * len * 0.6, cy + Math.sin(ang) * len * 0.6, s * 0.05, u > 0.7 ? WHITE : HOLO, a * glow * 0.6 * Math.sin(Math.PI * u), 3, ang);
    }
    for (const o of ORBIT) {
      const ang = o.a + t * o.speed;
      const ox = Math.cos(ang) * s * 0.2 * o.rr;
      const oy = Math.sin(ang) * s * 0.2 * o.rr * 0.35 + Math.cos(ang) * s * 0.2 * o.rr * o.tilt * 0.3;
      const nearSide = Math.sin(ang) > 0;
      pm.dot(cx + ox, cy + oy, s * o.size * 2, nearSide ? WHITE : HOLO, a * glow * (nearSide ? 0.9 : 0.4), 2, ang + Math.PI / 2);
    }
    pm.dot(cx, cy, s * 0.2 * (1 + 0.5 * b.flash), WHITE, a * Math.min(1, glow));
  } else {
    // Dark: a dim glass bead.
    solid.circle(cx, cy, s * 0.07).fill({ color: 0x24324a, alpha: a });
  }
  blade(-1, true);
  blade(1, true);
  return core;
}

// ---------------------------------------------------------------------------------------------------------
// Energy between the beacons

const PACKETS = (() => {
  const r = seq(2741);
  return Array.from({ length: 22 }, () => ({ off: r(), speed: 0.35 + r() * 0.45, side: (r() - 0.5) * 0.08, size: 0.035 + r() * 0.04 }));
})();
const SHED = (() => {
  const r = seq(6101);
  return Array.from({ length: 18 }, () => ({ at: r(), off: r(), life: 0.6 + r() * 0.6, drift: (r() - 0.5) * 0.4, size: 0.02 + r() * 0.03 }));
})();

/** A point on a quadratic arch from a to c, `lift` above the higher end, at s (0-1); and its direction. */
export function archPoint(a: Pt, c: Pt, lift: number, s: number): [number, number, number] {
  const mx = (a[0] + c[0]) / 2;
  const my = Math.min(a[1], c[1]) - lift;
  const u = 1 - s;
  const x = u * u * a[0] + 2 * u * s * mx + s * s * c[0];
  const y = u * u * a[1] + 2 * u * s * my + s * s * c[1];
  const dx = 2 * u * (mx - a[0]) + 2 * s * (c[0] - mx);
  const dy = 2 * u * (my - a[1]) + 2 * s * (c[1] - my);
  return [x, y, Math.atan2(dy, dx)];
}

/**
 * The stream of energy from a to c drawn as far as `reach` (0-1): a soft envelope, two braided filaments,
 * a hot core thread, packets with tails, sparks shed along it, a comet head while it is still reaching.
 * `surge` (0-1) brightens it and speeds it up (the lock).
 */
export function drawStream(pm: Motes, a: Pt, c: Pt, lift: number, reach: number, t: number, Rs: number, alpha: number, surge: number, seed: number, moving: boolean): void {
  if (reach <= 0 || alpha <= 0.01) return;
  const col = mix(HOLO, WHITE, surge * 0.6);
  // The envelope: big soft dots laid along the tangent.
  for (let i = 0; i <= 26; i++) {
    const s = (i / 26) * reach;
    const [x, y, d] = archPoint(a, c, lift, s);
    pm.dot(x, y, Rs * 0.2, DEEP, alpha * (0.07 + 0.08 * surge), 2.4, d);
  }
  // Two filaments braided round the line, swelling in the middle.
  const speed = moving ? 1 + surge : 0;
  for (let f = 0; f < 2; f++)
    for (let i = 0; i <= 54; i++) {
      const s = (i / 54) * reach;
      const [x, y, d] = archPoint(a, c, lift, s);
      const w = Math.sin(Math.PI * s) * 0.8 + 0.2;
      const off = Math.sin(s * Math.PI * 9 - t * 8 * speed + f * Math.PI + seed) * Rs * 0.06 * w;
      const nx = -Math.sin(d);
      const ny = Math.cos(d);
      pm.dot(x + nx * off, y + ny * off, Rs * 0.05, f ? CYAN : col, alpha * (0.45 + 0.3 * surge), 2.2, d);
    }
  // The hot core thread.
  for (let i = 0; i <= 34; i++) {
    const s = (i / 34) * reach;
    const [x, y, d] = archPoint(a, c, lift, s);
    pm.dot(x, y, Rs * 0.035, WHITE, alpha * (0.35 + 0.4 * surge) * (0.7 + 0.3 * Math.sin(t * 20 + i)), 3, d);
  }
  if (moving) {
    // Packets running along it, each with a short tail.
    for (const p of PACKETS) {
      const head = ((t * p.speed * (1 + 1.5 * surge) + p.off) % 1) * reach;
      for (let k = 0; k < 3; k++) {
        const s = head - k * 0.018;
        if (s < 0) continue;
        const [x, y, d] = archPoint(a, c, lift, s);
        pm.dot(x - Math.sin(d) * p.side * Rs, y + Math.cos(d) * p.side * Rs, Rs * p.size * 2 * (1 - k * 0.25), k ? CYAN : WHITE, alpha * (0.9 - k * 0.25), 2.6, d);
      }
    }
    // Sparks shed off it, falling and fading.
    for (const p of SHED) {
      const age = ((t + p.off * p.life) % p.life) / p.life;
      const s = p.at * reach;
      const [x, y] = archPoint(a, c, lift, s);
      pm.dot(x + p.drift * Rs * age, y + Rs * 0.55 * age * age, Rs * p.size * 2, age < 0.3 ? WHITE : HOLO, alpha * (1 - age) * 0.8, 1.6, Math.PI / 2);
    }
  }
  // The comet head while it reaches, with a tail behind.
  if (reach < 1 && moving) {
    const [x, y, d] = archPoint(a, c, lift, reach);
    pm.dot(x, y, Rs * 0.55, DEEP, alpha * 0.35);
    pm.dot(x, y, Rs * 0.28, CYAN, alpha * 0.7);
    pm.dot(x, y, Rs * 0.13, WHITE, alpha);
    for (let k = 1; k <= 8; k++) {
      const s = reach - k * 0.02;
      if (s < 0) break;
      const [tx, ty, td] = archPoint(a, c, lift, s);
      pm.dot(tx, ty, Rs * (0.16 - k * 0.014), k < 3 ? WHITE : CYAN, alpha * (1 - k / 9), 2.4, td);
    }
  }
}

/** A ring of particles round (x, y): radius r (squashed by the view), thickness by `width`, `flow` turning it. */
export function particleRing(pm: Motes, x: number, y: number, r: number, squash: number, n: number, size: number, col: number, alpha: number, flow = 0): void {
  if (alpha <= 0.01 || r < 1) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + flow;
    const flick = 0.65 + 0.35 * Math.sin(i * 2.7 + flow * 9);
    pm.dot(x + Math.cos(a) * r, y + Math.sin(a) * r * squash, size, i % 5 === 0 ? WHITE : col, alpha * flick, 2.4, Math.atan2(Math.cos(a) * squash, -Math.sin(a)));
  }
}

/** A hexagon's edge traced by particles, a bright runner going round it. */
export function particleHex(pm: Motes, corners: readonly Pt[], Rs: number, col: number, alpha: number, t: number): void {
  if (alpha <= 0.01) return;
  const per = 9;
  const runner = (t * 1.4) % 1;
  for (let e = 0; e < 6; e++) {
    const p = corners[e]!;
    const q = corners[(e + 1) % 6]!;
    const d = Math.atan2(q[1] - p[1], q[0] - p[0]);
    for (let i = 0; i < per; i++) {
      const u = i / per;
      const along = (e + u) / 6;
      const near = Math.max(0, 1 - Math.abs(((along - runner + 1.5) % 1) - 0.5) * 8);
      pm.dot(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, Rs * (0.05 + 0.05 * near), near > 0.5 ? WHITE : col, alpha * (0.5 + 0.5 * near), 2.6, d);
    }
  }
}
