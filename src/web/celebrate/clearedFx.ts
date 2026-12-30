/**
 * Two more Salvage milestones for the third Cleared sector (designer 2026-11-27: "additional 2 for "3rd
 * cleared sector""), in the pool with Sector Lock (salvageFx.ts), one picked at random per mission (I19).
 * Drawn on the Field in the close-up every kill shares (closeup.ts), zoomed less so the other Cleared
 * sectors show. Screen only: nothing here is a rule.
 *
 * Claim Markers (`salvageClaim`, about 4.8 s):
 * 1. A claim beacon (a lit solid in gunmetal, claimBeacon.ts; redrawn 2026-12-06, no paper cut-out) falls
 *    from above the page in a plasma wake and strikes the sector just cleared (playClaimStake): a flash, a
 *    shock ring of particles, dust and sparks, molten cracks that cool, a jolt. Its three legs fold out and
 *    bite, its slot and core light, a cone of light projects a turning hologram of the claim over it.
 * 2. Streams of energy (envelope, braided filaments, core thread, packets, shed sparks, a comet head) reach
 *    from its core to the other Cleared sectors; a smaller beacon rises out of the ground in each as its
 *    stream arrives (playClaimLink) and projects its own hologram.
 * 3. The three claims lock together (playClaimLock): the cores flare, the streams surge, the sectors' edges
 *    are traced by particles, rings of particles go out; "CLEARED · 2 / 3" turns to "3 / 3". The zoom eases back.
 *
 * Terrain Survey (`salvageSurvey`, about 4.8 s):
 * 1. A ping from the sector just cleared (playSurveyPing): range rings and a faint grid over the Field.
 * 2. A radar sweep of particles turns twice round the whole Field with a fading afterglow; each Cleared
 *    sector it passes answers with a blip (playSurveyBlip); contour lines bloom over the new sector, then
 *    over the others on the sweep's second pass.
 * 3. The survey is stamped (playSurveyLock): brackets snap round the three sectors, their edges flash;
 *    "CLEARED · 2 / 3" turns to "3 / 3". The zoom eases back.
 *
 * Energy is drawn with particles (designer 2026-11-20). The same for every Company (I25).
 */

import { Graphics } from "pixi.js";
import type { Step } from "../anim.js";
import { easeOut } from "../anim.js";
import { playClaimLink, playClaimLock, playClaimStake, playSurveyBlip, playSurveyLock, playSurveyPing } from "../briefing/soundHooks.js";
import { BEACON, HOLO, coreOf, drawBeacon, drawStream, mix, particleHex, particleRing } from "./claimBeacon.js";
import { type KillEnv, type KillTarget, type Motes, closeupStep, flat, glowSprite, hexCorners, motes, seq } from "./closeup.js";
import { othersOnScreen } from "./salvageFx.js";
import { CLAIM, SURVEY, span } from "./timeline.js";

const easeIn = (p: number) => p * p * p;
const WHITE = 0xffffff;
/** Terrain Survey: a soft phosphor. */
const PHOS = 0x8ff0c8;

// ---------------------------------------------------------------------------------------------------------
// Claim Markers

/** Where the hologram floats over a marker at (x, y). */
export const holoAt = (x: number, y: number, Rs: number, small = false): [number, number] => [x, y - Rs * (small ? 1.12 : 1.62)];
/** When the arch to the other Cleared sector i (0, 1) reaches it. */
export const claimArrive = (i: number) => CLAIM.arcs[0] + 0.4 + i * 0.25;
/** The size of the other sectors' beacons against the one that falls. */
const SMALL = 0.62;

const TRAIL = (() => {
  const r = seq(5521);
  return Array.from({ length: 60 }, () => ({ j: (r() - 0.5) * 0.3, back: r(), size: 0.04 + r() * 0.06, wob: r() * 6 }));
})();
const DUST = (() => {
  const r = seq(8123);
  return Array.from({ length: 110 }, () => ({ a: r() * Math.PI * 2, far: 0.6 + r() * 1.8, rise: 0.2 + r() * 0.7, size: 0.04 + r() * 0.08, tone: r() }));
})();
const SPARKS = (() => {
  const r = seq(4417);
  return Array.from({ length: 60 }, () => ({ a: -Math.PI / 2 + (r() - 0.5) * 2.6, v: 1.2 + r() * 2.4, size: 0.02 + r() * 0.03, life: 0.4 + r() * 0.5 }));
})();
const CRACKS = (() => {
  const r = seq(9931);
  return Array.from({ length: 7 }, (_, i) => ({ a: (i / 7) * Math.PI * 2 + r() * 0.5, len: 0.45 + r() * 0.45, bend: (r() - 0.5) * 0.6 }));
})();
const RISE = (() => {
  const r = seq(3389);
  return Array.from({ length: 40 }, () => ({ off: r(), at: r(), speed: 0.4 + r() * 0.5, size: 0.02 + r() * 0.035 }));
})();

/** The cone of light from a beacon's core up to its hologram: soft layers, scan rings rising, motes. */
function cone(pm: Motes, holo: Graphics, from: [number, number], to: [number, number], r: number, Rs: number, t: number, built: number, alpha: number, flash: number): void {
  if (built <= 0 || alpha <= 0.01) return;
  const [x0, y0] = from;
  const [x1, y1] = to;
  // Layers widening and fading (a soft volume, not one flat shape).
  for (let l = 0; l < 4; l++) {
    const w = r * (0.55 + l * 0.22);
    holo.poly([x0 - Rs * 0.02, y0, x0 + Rs * 0.02, y0, x1 + w, y1, x1 - w, y1]).fill({ color: HOLO, alpha: (0.06 - l * 0.012) * built * alpha + 0.05 * flash });
  }
  // Scan rings rising up the cone.
  for (let k = 0; k < 4; k++) {
    const u = (k / 4 + t * 0.7) % 1;
    const yy = y0 + (y1 - y0) * u * built;
    const rr = r * 0.95 * u;
    const n = Math.max(6, Math.round(16 * u + 4));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + t;
      pm.dot(x0 + (x1 - x0) * u + Math.cos(a) * rr, yy + Math.sin(a) * rr * 0.4, Rs * 0.04, Math.sin(a) > 0 ? WHITE : HOLO, alpha * built * 0.5 * Math.sin(Math.PI * u), 2, a + Math.PI / 2);
    }
  }
  // Motes drifting up inside it.
  for (const p of RISE) {
    const u = (p.off + t * p.speed) % 1;
    if (u > built) continue;
    const sx = (p.at - 0.5) * 1.6 * r * u;
    pm.dot(x0 + (x1 - x0) * u + sx, y0 + (y1 - y0) * u, Rs * p.size * 2, u > 0.7 ? WHITE : HOLO, alpha * 0.7 * Math.sin(Math.PI * u), 1.5, -Math.PI / 2);
  }
}

/** A hologram disc: a turning hexagon of particles, an inner ring, three chevrons and data ticks, seen at a slant. */
function hologram(pm: Motes, g: Graphics, x: number, y: number, r: number, t: number, built: number, alpha: number, flash: number): void {
  if (alpha <= 0.01 || built <= 0) return;
  const k = 0.42;
  const spin = t * 0.9;
  const col = flash > 0 ? WHITE : HOLO;
  // A soft disc of light under it.
  pm.dot(x, y, r * 1.2, 0x2a6cff, alpha * built * 0.3 + 0.2 * flash, 1 / k);
  pm.dot(x, y, r * 0.6, HOLO, alpha * built * 0.2 + 0.25 * flash, 1 / k);
  const corners = Array.from({ length: 6 }, (_, i) => spin + (i * Math.PI) / 3);
  // The hexagon's edge drawn on as it builds, a glow behind each dot.
  const n = 48;
  for (let i = 0; i < n * built; i++) {
    const u = (i / n) * 6;
    const e = Math.floor(u);
    const f = u - e;
    const a1 = corners[e % 6]!;
    const a2 = corners[(e + 1) % 6]!;
    const px = (Math.cos(a1) * (1 - f) + Math.cos(a2) * f) * r;
    const py = (Math.sin(a1) * (1 - f) + Math.sin(a2) * f) * r * k;
    const tw = 0.6 + 0.4 * Math.sin(t * 8 + i);
    pm.dot(x + px, y + py, r * 0.28, 0x2a6cff, alpha * 0.35 * tw);
    pm.dot(x + px, y + py, r * 0.13, col, alpha * tw, 1.8, Math.atan2(py, px) + Math.PI / 2);
  }
  // Corner nodes, brighter.
  for (let c = 0; c < 6 * built; c++) pm.dot(x + Math.cos(corners[c]!) * r, y + Math.sin(corners[c]!) * r * k, r * 0.14, WHITE, alpha * 0.9);
  // The inner ring turning the other way, data ticks round the outside, three chevrons.
  if (built > 0.5) {
    const b2 = (built - 0.5) * 2;
    for (let i = 0; i < 24; i++) {
      const a = -spin * 1.6 + (i / 24) * Math.PI * 2;
      if (i % 4 === 0) continue;
      pm.dot(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55 * k, r * 0.07, col, alpha * b2 * 0.8, 2, a + Math.PI / 2);
    }
    for (let i = 0; i < 36; i++) {
      const a = spin * 0.5 + (i / 36) * Math.PI * 2;
      const on = Math.sin(i * 1.7 + t * 3) > 0.2;
      if (!on) continue;
      pm.dot(x + Math.cos(a) * r * 1.22, y + Math.sin(a) * r * 1.22 * k, r * 0.05, HOLO, alpha * b2 * 0.55, 2.5, a);
    }
    for (let c = 0; c < 3; c++) {
      const a = spin + (c * 2 * Math.PI) / 3;
      const cx = x + Math.cos(a) * r * 0.28;
      const cy = y + Math.sin(a) * r * 0.28 * k;
      for (const side of [2.3, -2.3]) {
        const ex = cx + Math.cos(a + side) * r * 0.12;
        const ey = cy + Math.sin(a + side) * r * 0.12 * k;
        const tx = cx + Math.cos(a) * r * 0.1;
        const ty = cy + Math.sin(a) * r * 0.1 * k;
        for (let j = 0; j <= 3; j++) pm.dot(ex + (tx - ex) * (j / 3), ey + (ty - ey) * (j / 3), r * 0.06, col, alpha * b2 * 0.9);
      }
    }
  }
  if (flash > 0) g.ellipse(x, y, r * 1.05, r * 1.05 * k).fill({ color: HOLO, alpha: 0.2 * flash });
}

/** Claim Markers as a Field step (and its still picture). */
export function claimStep(env: KillEnv, k: KillTarget): Step {
  const C = CLAIM;
  return closeupStep(env, k, {
    times: { total: C.total, zoomIn: C.zoomIn, back: C.back, breakAt: C.impact, wreckIn: C.wreckIn, label: C.label, count: C.count, stillAt: C.count + 0.4 },
    title: "CLEARED",
    accent: HOLO,
    ink: 0xeef8ff,
    inkLine: 0x0b2c42,
    size: 0.13,
    hole: 1.6,
    focus: (wide) => (wide ? [0.42, 0.6] : [0.5, 0.5]),
    dark: () => 0.55,
    build: (back, front) => {
      const plain = new Graphics();
      back.addChild(plain);
      const light = new Graphics();
      light.blendMode = "add";
      back.addChild(light);
      const solid = new Graphics();
      front.addChild(solid);
      const hi = new Graphics();
      hi.blendMode = "add";
      front.addChild(hi);
      const holo = new Graphics();
      holo.blendMode = "add";
      front.addChild(holo);
      const pm = motes(front, 2600);
      const flash = glowSprite(front, WHITE);
      return { plain, light, solid, hi, holo, pm, flash };
    },
    shake: (t, Rs) => {
      const u = span(t, [C.impact, C.impact + 0.3]);
      const a = u > 0 && u < 1 ? Rs * 0.07 * (1 - u) ** 2 : 0;
      return [a * Math.sin(u * 37) * 0.4, a * Math.cos(u * 51)];
    },
    tile: () => ({ scale: 1, alpha: 1 }),
    sounds: (crossed) => {
      if (crossed(C.impact)) playClaimStake();
      for (let i = 0; i < 2; i++) if (crossed(claimArrive(i))) playClaimLink(i);
      if (crossed(C.lock)) playClaimLock();
    },
    draw: (f, b) => {
      const { t, still, Sx, Sy, Rs } = f;
      const light = b.light.clear();
      const solid = b.solid.clear();
      const hi = b.hi.clear();
      const holo = b.holo.clear();
      const plain = b.plain.clear();
      const pm = b.pm;
      pm.begin();
      const landed = still || t >= C.impact;
      const fade = still ? 1 : 1 - span(t, [C.back[0] - 0.2, C.back[0] + 0.4]);
      const others = othersOnScreen(env, k, f);
      const locked = still || t >= C.lock;
      const lf = still ? 1 : span(t, [C.lock, C.lock + 0.45]);
      const lockFlash = locked && lf < 1 ? 1 - lf : 0;
      const surge = still ? 0.3 : locked ? 0.3 + 0.7 * (1 - span(t, C.glow)) : 0;
      const moving = !still;

      // The beacon that falls: from above the page on a trail of plasma, then standing with its legs out.
      const foot: [number, number] = [Sx, Sy + Rs * 0.08];
      const fall = still ? 1 : easeIn(span(t, C.drop));
      const fromY = -Rs * 0.4;
      const yFoot = landed ? foot[1] : fromY + (foot[1] - fromY) * fall;
      const showStake = still || t >= C.drop[0];
      const leg = still ? 1 : easeOut(span(t, C.unfold));
      const power = still ? 1 : span(t, [C.impact + 0.1, C.unfold[1] + 0.1]);
      // The ground where it lands: a scorch and molten cracks that cool.
      if (landed && fade > 0.01) {
        const cool = still ? 1 : span(t, [C.impact, C.impact + 1.6]);
        plain.ellipse(Sx, foot[1], Rs * 0.62, Rs * 0.26).fill({ color: 0x050506, alpha: 0.35 * fade });
        plain.ellipse(Sx, foot[1], Rs * 0.4, Rs * 0.16).fill({ color: 0x050506, alpha: 0.3 * fade });
        for (const c of CRACKS) {
          const n = 8;
          for (let i = 1; i <= n; i++) {
            const u = i / n;
            const a = c.a + c.bend * u;
            const d = Rs * 0.28 + Rs * c.len * u * (still ? 1 : easeOut(span(t, [C.impact, C.impact + 0.25])));
            const heat = (1 - cool) * (1 - u * 0.6);
            const col = mix(0x802010, mix(BEACON, 0xffe8c0, heat), heat);
            pm.dot(Sx + Math.cos(a) * d, foot[1] + Math.sin(a) * d * 0.4, Rs * 0.06 * (1 - u * 0.5), col, fade * (0.2 + 0.7 * heat), 2, a);
          }
        }
      }
      if (showStake && fade > 0.01) {
        // Its trail while it falls: a plasma wake, hot at the beacon, cooling behind.
        if (!landed && !still)
          for (const p of TRAIL) {
            const yy = yFoot - Rs * 1.0 - p.back * Rs * 2.4 * (0.4 + fall);
            const w = p.j * Rs * (0.4 + p.back) + Math.sin(t * 20 + p.wob) * Rs * 0.02;
            pm.dot(Sx + w, yy, Rs * p.size * 2 * (1 + p.back), p.back < 0.25 ? 0xffe8c8 : p.back < 0.6 ? BEACON : 0x5a6a80, 0.85 * (1 - p.back), 3.5, Math.PI / 2);
          }
        drawBeacon(solid, hi, pm, Sx, yFoot, Rs, t, { scale: 1, rise: 1, legs: landed ? leg : 0, power: landed ? power : 0.15, flash: lockFlash, heat: landed ? Math.max(0, 1 - span(t, [C.impact, C.impact + 0.5])) * 0.6 : 0.4 + 0.6 * fall, alpha: fade });
      }

      // Impact: a flash, a shock ring of particles, dust thrown up and falling, sparks.
      const im = still ? 1 : span(t, [C.impact, C.impact + 0.8]);
      b.flash.visible = landed && !still && im < 0.6;
      b.flash.position.set(Sx, foot[1]);
      b.flash.width = Rs * (1 + 3 * easeOut(im));
      b.flash.height = Rs * (0.6 + 1.6 * easeOut(im));
      b.flash.alpha = 0.8 * (1 - im / 0.6) ** 1.5;
      if (landed && !still && im < 1) {
        const e = easeOut(im);
        particleRing(pm, Sx, foot[1], Rs * (0.3 + 2.1 * e), 0.42, 70, Rs * 0.07 * (1 - im * 0.5), HOLO, 0.8 * (1 - im));
        particleRing(pm, Sx, foot[1], Rs * (0.2 + 1.2 * e), 0.42, 40, Rs * 0.06, BEACON, 0.6 * (1 - im) ** 2);
        for (const p of DUST) {
          const d = Rs * (0.25 + p.far * e);
          const up = Rs * p.rise * (im * 1.4 - im * im * 1.1);
          pm.dot(Sx + Math.cos(p.a) * d, foot[1] + Math.sin(p.a) * d * 0.42 - up, Rs * p.size * 2 * (1 + im), mix(0x6a5848, 0xc8b8a0, p.tone), 0.55 * (1 - im), 1.4, p.a);
        }
        for (const p of SPARKS) {
          const age = (t - C.impact) / p.life;
          if (age >= 1) continue;
          const vx = Math.cos(p.a) * p.v * Rs;
          const vy = Math.sin(p.a) * p.v * Rs;
          const tt = t - C.impact;
          const x = Sx + vx * tt;
          const y = foot[1] + vy * tt + Rs * 3.2 * tt * tt;
          pm.dot(x, y, Rs * p.size * 2, age < 0.4 ? 0xfff0d0 : BEACON, 1 - age, 3, Math.atan2(vy + Rs * 6.4 * tt, vx));
        }
      }

      // The hologram over it: a cone of light up from the core, the disc building.
      const [cx, cy] = coreOf(Sx, foot[1], Rs, 1);
      const [hx, hy] = holoAt(Sx, Sy, Rs);
      const hb = still ? 1 : span(t, C.holo);
      if (hb > 0 && fade > 0.01) {
        cone(pm, holo, [cx, cy], [hx, hy], Rs * 0.8, Rs, t, hb, fade, lockFlash);
        hologram(pm, holo, hx, hy, Rs * 0.8, t, hb, fade, lockFlash);
      }

      // Streams of energy to the other Cleared sectors; their beacons rise out of the ground as each arrives.
      others.forEach(([ox, oy], i) => {
        const ofoot: [number, number] = [ox, oy + Rs * 0.05];
        const arrive = claimArrive(i);
        const rise = still ? 1 : easeOut(span(t, [arrive - 0.15, arrive + 0.3]));
        const [ocx, ocy] = coreOf(ofoot[0], ofoot[1], Rs, SMALL, rise);
        const reach = still ? 1 : span(t, [C.arcs[0] + i * 0.25, arrive]);
        if (reach > 0 && fade > 0.01) {
          const lift = Rs * 0.55 + Math.hypot(ocx - cx, ocy - cy) * 0.14;
          const end = coreOf(ofoot[0], ofoot[1], Rs, SMALL, 1);
          drawStream(pm, [cx, cy], end, lift, reach, t, Rs, fade, surge, i * 1.7, moving);
        }
        if (rise > 0.01 && fade > 0.01) {
          // The ground breaks as it rises: a ring of particles, dust.
          if (!still) {
            const g = span(t, [arrive - 0.15, arrive + 0.6]);
            if (g > 0 && g < 1) {
              particleRing(pm, ox, ofoot[1], Rs * (0.25 + 1.0 * easeOut(g)), 0.42, 44, Rs * 0.06, HOLO, 0.75 * (1 - g));
              for (let d = 0; d < 24; d++) {
                const a = (d / 24) * Math.PI * 2 + i;
                const r = Rs * (0.2 + 0.6 * easeOut(g));
                pm.dot(ox + Math.cos(a) * r, ofoot[1] + Math.sin(a) * r * 0.42 - Rs * 0.3 * g * (1 - g) * 4 * ((d % 3) / 3), Rs * 0.06, 0xa89880, 0.5 * (1 - g), 1.3, a);
              }
            }
          }
          plain.ellipse(ox, ofoot[1], Rs * 0.4, Rs * 0.16).fill({ color: 0x050506, alpha: 0.3 * fade * rise });
          const opower = still ? 1 : span(t, [arrive, arrive + 0.35]);
          drawBeacon(solid, hi, pm, ofoot[0], ofoot[1], Rs, t + i * 0.7, { scale: SMALL, rise, legs: still ? 1 : easeOut(span(t, [arrive + 0.05, arrive + 0.4])), power: opower, flash: lockFlash + (still ? 0 : Math.max(0, 1 - span(t, [arrive, arrive + 0.3]))), heat: 0, alpha: fade });
          const woke = still ? 1 : span(t, [arrive + 0.15, arrive + 0.6]);
          if (woke > 0) {
            const [mx, my] = holoAt(ox, oy, Rs, true);
            cone(pm, holo, [ocx, ocy], [mx, my], Rs * 0.55, Rs, t + i, woke, fade, lockFlash);
            hologram(pm, holo, mx, my, Rs * 0.55, t + i, woke, fade, lockFlash);
          }
        }
      });

      // Lock: the three sectors' edges traced by particles, rings of particles going out from each.
      if (locked && fade > 0.01) {
        const pts: [number, number][] = [[Sx, Sy], ...others];
        for (const [x, y] of pts) {
          const corners = hexCorners(x, y, Rs);
          light.poly(flat(corners)).stroke({ width: Rs * 0.12, color: HOLO, alpha: (still ? 0.06 : 0.05 + 0.12 * lockFlash) * fade });
          particleHex(pm, corners, Rs, lockFlash > 0 ? WHITE : HOLO, (still ? 0.6 : 0.55 + 0.45 * lockFlash) * fade, t);
          if (!still && lf < 1) {
            particleRing(pm, x, y, Rs * (1 + 1.5 * easeOut(lf)), 0.85, 56, Rs * 0.07 * (1 - lf * 0.5), HOLO, 0.75 * (1 - lf), t * 0.5);
            particleRing(pm, x, y, Rs * (0.9 + 0.8 * easeOut(lf)), 0.85, 30, Rs * 0.05, WHITE, 0.6 * (1 - lf) ** 2, -t);
          }
        }
      }
      pm.end();
    },
  });
}

// ---------------------------------------------------------------------------------------------------------
// Terrain Survey

/** The sweep's angle at time t: from straight up, clockwise, twice round over SURVEY.sweep. */
export function sweepAngle(t: number): number {
  return -Math.PI / 2 + 4 * Math.PI * span(t, SURVEY.sweep);
}
/** The two times the sweep passes the angle phi. */
export function passTimes(phi: number): [number, number] {
  const u = ((((phi + Math.PI / 2) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (4 * Math.PI);
  const [a, c] = SURVEY.sweep;
  return [a + u * (c - a), a + (u + 0.5) * (c - a)];
}

const CONTOUR = (() => {
  const r = seq(3191);
  return Array.from({ length: 3 }, () => ({ p1: r() * 6, p2: r() * 6, a1: 0.08 + r() * 0.08, a2: 0.04 + r() * 0.05 }));
})();

/** Contour lines over one sector: four wavy loops, drawn as particles, growing from the inside out. */
function contours(pm: ReturnType<typeof motes>, x: number, y: number, Rs: number, grow: number, alpha: number, t: number, which: number): void {
  const c = CONTOUR[which % 3]!;
  for (let k = 0; k < 4; k++) {
    const g = Math.max(0, Math.min(1, grow * 4 - k));
    if (g <= 0) continue;
    const r0 = Rs * (0.22 + 0.19 * k) * (0.85 + 0.15 * easeOut(g));
    const n = 26 + k * 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = r0 * (1 + c.a1 * Math.sin(3 * a + c.p1 + k * 0.6) + c.a2 * Math.sin(5 * a + c.p2 - k));
      pm.dot(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.9, Rs * 0.075, k === 3 ? WHITE : PHOS, alpha * g * (0.7 + 0.3 * Math.sin(t * 3 - k + i * 0.3)));
    }
  }
}

/** Terrain Survey as a Field step (and its still picture). */
export function surveyStep(env: KillEnv, k: KillTarget): Step {
  const S = SURVEY;
  let blips: number[] = [];
  return closeupStep(env, k, {
    times: { total: S.total, zoomIn: S.zoomIn, back: S.back, breakAt: S.wreckIn[0], wreckIn: S.wreckIn, label: S.label, count: S.count, stillAt: S.count + 0.4 },
    title: "CLEARED",
    accent: PHOS,
    ink: 0xeafff5,
    inkLine: 0x0b3a2c,
    size: 0.12,
    hole: 1.6,
    dark: () => 0.6,
    build: (back) => {
      const grid = new Graphics();
      grid.blendMode = "add";
      back.addChild(grid);
      const light = new Graphics();
      light.blendMode = "add";
      back.addChild(light);
      const pm = motes(back, 1000);
      return { grid, light, pm };
    },
    tile: () => ({ scale: 1, alpha: 1 }),
    sounds: (crossed) => {
      if (crossed(S.ping)) playSurveyPing();
      blips.forEach((at, i) => {
        if (crossed(at)) playSurveyBlip(i % 2);
      });
      if (crossed(S.lock)) playSurveyLock();
    },
    draw: (f, b) => {
      const { t, still, Sx, Sy, Rs, w, h } = f;
      const grid = b.grid.clear();
      const light = b.light.clear();
      b.pm.begin();
      const fade = still ? 1 : 1 - span(t, [S.back[0] - 0.2, S.back[0] + 0.4]);
      const others = othersOnScreen(env, k, f);
      const far = Math.max(Math.hypot(Sx, Sy), Math.hypot(w - Sx, Sy), Math.hypot(Sx, h - Sy), Math.hypot(w - Sx, h - Sy));
      const times = others.map(([ox, oy]) => passTimes(Math.atan2(oy - Sy, ox - Sx)));
      blips = times.flat();

      // Range rings and a faint grid, from the ping.
      const pg = still ? 1 : span(t, [S.ping, S.ping + 0.8]);
      if (pg > 0 && fade > 0.01) {
        for (let i = 1; i * Rs * 1.5 < far; i++) {
          const rr = Rs * 1.5 * i;
          if (rr > far * easeOut(pg) + Rs) break;
          grid.circle(Sx, Sy, rr).stroke({ width: 1, color: PHOS, alpha: 0.16 * fade });
        }
        grid.moveTo(Sx - far, Sy).lineTo(Sx + far, Sy).stroke({ width: 1, color: PHOS, alpha: 0.12 * fade * pg });
        grid.moveTo(Sx, Sy - far).lineTo(Sx, Sy + far).stroke({ width: 1, color: PHOS, alpha: 0.12 * fade * pg });
        if (!still && pg < 1) {
          const rr = Rs * 0.4 + far * easeOut(pg);
          for (let i = 0; i < 90; i++) {
            const a = (i / 90) * Math.PI * 2;
            b.pm.dot(Sx + Math.cos(a) * rr, Sy + Math.sin(a) * rr, Rs * 0.08, i % 6 ? PHOS : WHITE, 0.85 * (1 - pg), 2.5, a + Math.PI / 2);
          }
        }
      }

      // The sweep: a line of particles out to the Field's far corner with an afterglow behind it.
      const sw = span(t, S.sweep);
      if (!still && sw > 0 && sw < 1) {
        const th = sweepAngle(t);
        const n = 30;
        // A soft wedge of afterglow behind the line.
        for (let j = 0; j < 8; j++) {
          const a1 = th - j * 0.09;
          const a2 = th - (j + 1) * 0.09;
          light.poly([Sx, Sy, Sx + Math.cos(a1) * far, Sy + Math.sin(a1) * far, Sx + Math.cos(a2) * far, Sy + Math.sin(a2) * far]).fill({ color: PHOS, alpha: 0.12 * (1 - j / 8) ** 2 * fade });
        }
        for (let j = 0; j < 16; j++) {
          const a = th - j * 0.045;
          const al = (j === 0 ? 1 : 0.7 * (1 - j / 16) ** 1.5) * fade;
          for (let i = 1; i <= n; i++) {
            const rr = (far * i) / n;
            b.pm.dot(Sx + Math.cos(a) * rr, Sy + Math.sin(a) * rr, Rs * (j === 0 ? 0.11 : 0.08), j === 0 && i % 5 === 0 ? WHITE : PHOS, al * (0.5 + 0.5 * Math.sin(i * 1.7 + j)), 2, a + Math.PI / 2);
          }
        }
        light.moveTo(Sx, Sy).lineTo(Sx + Math.cos(th) * far, Sy + Math.sin(th) * far).stroke({ width: Math.max(1, Rs * 0.02), color: WHITE, alpha: 0.6 * fade });
      }

      // Each other Cleared sector blips as the sweep passes; contours bloom on its second pass.
      others.forEach(([ox, oy], i) => {
        for (const [p, at] of times[i]!.entries()) {
          const u = still ? 1 : span(t, [at, at + 0.6]);
          if (u > 0 && u < 1) {
            light.circle(ox, oy, Rs * (0.3 + 1.1 * easeOut(u))).stroke({ width: Math.max(1, Rs * 0.05 * (1 - u)), color: p ? WHITE : PHOS, alpha: 0.85 * (1 - u) });
            light.poly(flat(hexCorners(ox, oy, Rs))).stroke({ width: 2, color: PHOS, alpha: 0.8 * (1 - u) });
            b.pm.dot(ox, oy, Rs * 0.5 * (1 - u), WHITE, 1 - u);
          }
        }
        const g = still ? 1 : span(t, [times[i]![1], times[i]![1] + 0.6]);
        contours(b.pm, ox, oy, Rs, g, fade, t, i + 1);
      });
      contours(b.pm, Sx, Sy, Rs, still ? 1 : span(t, [S.contour[0], S.contour[0] + 0.8]), fade, t, 0);

      // The stamp: brackets snap round the three sectors, their edges flash.
      const lk = still ? 1 : span(t, [S.lock, S.lock + 0.35]);
      if (lk > 0 && fade > 0.01) {
        const pts: [number, number][] = [[Sx, Sy], ...others];
        for (const [x, y] of pts) {
          const r = Rs * (1.25 + 0.6 * (1 - easeOut(lk)));
          const arm = Rs * 0.3;
          for (const [dx, dy] of [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ] as const) {
            const cx = x + dx * r * 0.8;
            const cy = y + dy * r * 0.8;
            light
              .moveTo(cx - dx * arm, cy)
              .lineTo(cx, cy)
              .lineTo(cx, cy - dy * arm)
              .stroke({ width: Math.max(1.5, Rs * 0.04), color: lk < 1 ? WHITE : PHOS, alpha: 0.9 * lk * fade });
          }
          light.poly(flat(hexCorners(x, y, Rs))).stroke({ width: 2.5, color: lk < 1 ? WHITE : PHOS, alpha: (0.4 + 0.5 * (1 - lk)) * lk * fade });
        }
      }
      b.pm.end();
    },
  });
}
