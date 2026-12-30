/**
 * Mission Complete, the win (designer 2026-11-20; plan agreed that day). It plays when the mission is
 * won (8.2), once the Field's animations of the winning answer have finished and the Trophies that came
 * in with it have flown to the Mission bar; then the Upgrade sheet (or the next screen) opens.
 *
 * 1. Trophy (0-1.0 s): the Field dims a little; the Mission bar's cells flare one after another, and the
 *    last one bursts.
 * 2. Energy sweep (1.0-2.2 s; designer 2026-11-20, I23 then I24: was a ring, then a shine): a crackling
 *    front of energy sweeps across the whole Field, away from the sector the unit left (left to right
 *    after the Developer tool), an ionised wake and ripples behind it, filaments and a spray of particles
 *    off it; energy traces each sector's edge as it passes, throwing off sparks; the units shiver. It comes
 *    in and goes out beyond the Field's edges, so it never stands still on the Field. The same colours
 *    for every Company.
 * 3. Banner (2.2-3.8 s): "MISSION COMPLETE" slams in across the middle of the Field, "ALPHA ELIMINATED
 *    · 6 / 6" under it (I20, to try), and one badge per unit of the objective drops into a row, 0.1 s apart.
 * 4. Clear (3.8-5.0 s): sparks drift, everything fades.
 *
 * Two taps skip it (the screen's CelebrationSkip). Reduced motion and Instant: the banner still for
 * STILL seconds. Every moving thing is worked out from the time alone. Screen only: no rule here.
 *
 * This component also plays the other wins (designer 2026-11-21), on the same page and the same props:
 * Perimeter Sweep (sweepFx.ts), Sector Flip (flipFx.ts), Chain Surge (chainSurgeFx.ts), Beacon Spiral (beaconFx.ts),
 * Resonance (resonanceFx.ts), Murmuration (murmurationFx.ts), Singularity (singularityFx.ts), Armillary (armillaryFx.ts) (the last six designer 2026-11-27), Aurora (auroraFx.ts) and Circuit Trace (circuitFx.ts) (designer 2026-11-28), Flyover
 * (flyoverFx.ts, designer 2026-12-05). It waits for the Field and the Trophies'
 * flight, then plays the piece picked for the mission (`show.piece`), and every mission won has one:
 * Eliminate Alpha, Beta, Gamma, and Salvage.
 */

import { scope } from "../scope.js";
import { holdFlat, isFlat } from "../tilt.js";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { easeOut, easeOutBack } from "../anim.js";
import {
  onAltWinDebrief,
  onAltWinTrophyLock,
  onBeaconPillar,
  onBeaconStrike,
  onArmillaryLaunch,
  onAuroraCrown,
  onAuroraCurtain,
  onAuroraRise,
  onCircuitEntry,
  onCircuitLock,
  onCircuitPower,
  onFlyoverApproach,
  onFlyoverBar,
  onFlyoverBoom,
  onFlyoverPass,
  onFlyoverSalute,
  onArmillaryLock,
  onArmillarySpin,
  onResonanceDrop,
  onResonanceLock,
  onResonancePulse,
  onResonanceSplash,
  onSingularityFeed,
  onSingularityNova,
  onSingularityPull,
  onBadgeDrop,
  onMissionBarBurst,
  onSectorLift,
  onSectorSlam,
  onSurgeLeap,
  onSurgeStrike,
  onSurgeUplink,
  onSwarmBurst,
  onSwarmClaim,
  onSwarmForm,
  onSwarmRelease,
  onTrophyCellIgnite,
  onUpgradeSheetOpen,
  onVictoryBannerSlam,
  onVictoryWave,
  playMissionComplete,
  playTrophyLand,
  playWinSweep,
} from "../briefing/soundHooks.js";
import { trophyFlights } from "../flyers.js";
import { glyphBadgeUrl } from "../glyphs.js";
import { isStill, speedFactor } from "../motion.js";
import type { WinShow } from "./detect.js";
import { backAt as hdBackAt, HOLD } from "./hd/play.js";
import { startWin, type WinPlayer, winStageReady } from "./hd/win.js";
import { WIN_FILMS } from "./hd/winFilms.js";
import { readPref } from "../briefing/prefs.js";
import { FIRST } from "./pieces.js";
import { type Strike, beaconLook, paintBeacon, spiralOrder } from "./beaconFx.js";
import { type Leap, paintSurge, surgeLook, surgeTree } from "./chainSurgeFx.js";
import { type Flight, flightOf, murmurLook, paintMurmuration } from "./murmurationFx.js";
import { type Ripples, beatTimes, latticeOf, paintResonance, resonanceLook, ripplesOf } from "./resonanceFx.js";
import { boardJolt, flipLook, flipStarts, paintFlip } from "./flipFx.js";
import { arrival, shineAt } from "./shine.js";
import { burstAt, cellAt, paintSweep, recoil } from "./sweepFx.js";
import { ARMILLARY, AURORA, BEACON, CIRCUIT, FLIP, FLY, FLYOVER, KILL_TIMES, MURMUR, RESONANCE, SINGULAR, STILL, SURGE, SWEEP, WIN, span } from "./timeline.js";
import { auroraLook, paintAurora } from "./auroraFx.js";
import { type Circuit, circuitLook, circuitOf, paintCircuit } from "./circuitFx.js";
import { type FlyPlan, flyoverLook, flyPlanOf, paintFlyover } from "./flyoverFx.js";
import { armillaryLook, armillaryPlan, paintArmillary } from "./armillaryFx.js";
import { paintSingularity, singularityLook } from "./singularityFx.js";
import { type Geo, dot, keepUp, measure, rgba, seq } from "./winKit.js";

/** How a sector's tile is moved for a frame of a win: shaken, lifted (scale), squashed top to bottom (sy, a flip), hidden, drawn in front. */
export type Shake = (key: string, now: number) => { dx: number; dy: number; scale?: number; sy?: number; alpha?: number; z?: number } | undefined;

export interface MissionWinProps {
  show: WinShow;
  /** How many of the objective's Trophies the Mission bar holds back (still flying in). */
  onHold: (n: number) => void;
  /** The units' shiver as the shine passes (installed while the piece plays). */
  onShake: (f: Shake | undefined) => void;
  onDone: () => void;
  /** The kill celebration is playing on the Field (both in one answer: the Trophy flies as its camera pulls out). */
  killOn?: boolean | undefined;
}

/**
 * One energy colour for every Company (designer 2026-11-20: the mission celebrations look the same for
 * every Company's vessel), with violet in the wake.
 */
const ENERGY = "92 214 255";
const VIOLET = "170 128 255";

const DRIFT = (() => {
  const r = seq(5150);
  return Array.from({ length: 48 }, () => ({ x: r(), born: 2.45 + r() * 2.2, life: 1.1 + r() * 0.9, rise: 0.18 + r() * 0.3, size: 1.2 + r() * 2.2, gold: r() < 0.55, wob: r() * 6 }));
})();
/** The sweep's spray: where across the front (0-1), when it leaves the front (0-1 of the sweep), how it moves and fades. */
const SPRAY = (() => {
  const r = seq(4417);
  return Array.from({ length: 340 }, () => ({ v: r(), born: r(), kick: r() < 0.25 ? 0.2 + r() * 0.5 : -0.1 - r() * 0.25, drift: (r() - 0.5) * 0.8, life: 0.45 + r() * 0.9, size: 0.5 + r() * 1.3, c: r() < 0.35 ? 0 : r() < 0.8 ? 1 : 2 }));
})();
/** Particles riding the front: where along it, how they flow and flicker. */
const RIDE = (() => {
  const r = seq(2291);
  return Array.from({ length: 110 }, () => ({ v: r(), flow: (r() - 0.5) * 0.12, off: r() - 0.5, size: 0.4 + r(), fq: 8 + r() * 20 }));
})();
/** Sparks off a sector's edge as its energy trace passes (a few sets, so neighbours differ). */
const SECTOR_SPARKS = Array.from({ length: 7 }, (_, k) => {
  const r = seq(700 + k * 31);
  return Array.from({ length: 16 }, (_, j) => ({ along: r(), side: j % 2 ? 1 : -1, speed: 0.6 + r() * 1.1, swirl: (r() - 0.5) * 0.8, life: 0.35 + r() * 0.45, size: 0.6 + r() * 0.9, white: r() < 0.45 }));
});
const BURST = (() => {
  const r = seq(808);
  return Array.from({ length: 16 }, () => ({ a: r() * Math.PI * 2, far: 1.6 + r() * 2.2, gold: r() < 0.6 }));
})();

/** One frame of the canvas at time t (s); `still`: the held picture. */
function paint(g: CanvasRenderingContext2D, geo: Geo, t: number, still: boolean, fade: number, badges: DOMRect[], bandBox: DOMRect | undefined): void {
  const { fx, fy, fw, fh, tile } = geo;
  const P = ENERGY;
  const out = still ? 1 - fade : span(t, WIN.out);
  const all = 1 - out;
  // The Field dims a little (its own tiles: MissionWin's onShake).
  if (still) return;

  // Act 1: the cells flare one after another; the last one bursts.
  g.save();
  g.globalCompositeOperation = "lighter";
  geo.cells.forEach((c, i) => {
    const at = WIN.cellsAt + i * WIN.cellStep;
    const age = t - at;
    if (age < 0 || age > 0.5) return;
    const k = age < 0.06 ? age / 0.06 : Math.exp(-(age - 0.06) / 0.14);
    const x = c.left + c.width / 2;
    const y = c.top + c.height / 2;
    const R = Math.max(c.height, c.width) * 2.4;
    const grd = g.createRadialGradient(x, y, 0, x, y, R);
    grd.addColorStop(0, `rgba(255,246,214,${(0.95 * k).toFixed(3)})`);
    grd.addColorStop(0.35, `rgba(255,200,90,${(0.5 * k).toFixed(3)})`);
    grd.addColorStop(1, "rgba(255,170,60,0)");
    g.fillStyle = grd;
    g.fillRect(x - R, y - R, 2 * R, 2 * R);
  });
  const last = geo.cells[geo.cells.length - 1];
  if (last) {
    const at = WIN.cellsAt + (geo.cells.length - 1) * WIN.cellStep + WIN.burstAfter;
    const u = span(t, [at, at + 0.6]);
    if (u > 0 && u < 1) {
      const x = last.left + last.width / 2;
      const y = last.top + last.height / 2;
      const s = Math.max(10, last.height);
      g.strokeStyle = `rgba(255,236,170,${(0.9 * (1 - u)).toFixed(3)})`;
      g.lineWidth = 1 + 3 * (1 - u);
      g.beginPath();
      g.arc(x, y, s * (0.6 + 2.6 * easeOut(u)), 0, Math.PI * 2);
      g.stroke();
      for (const b of BURST) {
        const r0 = s * (0.5 + b.far * easeOut(u));
        g.fillStyle = b.gold ? `rgba(255,214,120,${(1 - u).toFixed(3)})` : rgba(P, 1 - u);
        g.beginPath();
        g.arc(x + Math.cos(b.a) * r0, y + Math.sin(b.a) * r0, 1.6 + 1.2 * (1 - u), 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  g.restore();

  // Act 2: the energy sweep, clipped to the Field: a crackling front of energy with an ionised wake,
  // filaments and a spray of particles; each sector's edge is traced by energy that throws off sparks.
  g.save();
  g.beginPath();
  g.rect(fx, fy, fw, fh);
  g.clip();
  g.globalCompositeOperation = "lighter";
  const sh = geo.shine;
  const px = -sh.uy;
  const py = sh.ux;
  // The front's wobble across its length (pixels along the sweep), alive in time.
  const wob = (v: number, at: number) => {
    const w = v / tile;
    return sh.band * 0.1 * (0.6 * Math.sin(w * 1.1 + at * 7) + 0.3 * Math.sin(w * 2.7 - at * 13) + 0.15 * Math.sin(w * 6.1 + at * 29));
  };
  const proj = [0, px * fw, py * fh, px * fw + py * fh];
  const v0 = Math.min(...proj) - tile;
  const v1 = Math.max(...proj) + tile;
  const at = (s0: number, v: number): [number, number] => [fx + sh.ux * s0 + px * v, fy + sh.uy * s0 + py * v];
  const mid = shineAt(sh, t);
  const STEPS = 44;
  const line = (back: number, lag: number) => {
    g.beginPath();
    for (let i = 0; i <= STEPS; i++) {
      const v = v0 + ((v1 - v0) * i) / STEPS;
      const [x, y] = at(mid - back + wob(v, t - lag), v);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
  };
  if (t >= WIN.wave[0] && t <= WIN.wave[1]) {
    const flick = 0.82 + 0.18 * Math.sin(t * 61) * Math.sin(t * 23);
    // The ionised wake behind the front, and a faint glow ahead of it.
    const L = sh.wake;
    const [ax, ay] = at(mid + sh.band * 0.3, 0);
    const [bx, by] = at(mid - L, 0);
    const wake = g.createLinearGradient(ax, ay, bx, by);
    wake.addColorStop(0, rgba(ENERGY, 0));
    wake.addColorStop(0.12, rgba(ENERGY, 0.2 * all));
    wake.addColorStop(0.2, rgba(VIOLET, 0.12 * all));
    wake.addColorStop(1, rgba(VIOLET, 0));
    g.fillStyle = wake;
    g.fillRect(fx, fy, fw, fh);
    // Interference ripples trailing behind it.
    [0.45, 0.95, 1.5].forEach((o, i) => {
      line(sh.band * o, 0.05 * (i + 1));
      g.strokeStyle = rgba(i === 2 ? VIOLET : ENERGY, [0.4, 0.24, 0.14][i]! * all);
      g.lineWidth = 1.6;
      g.stroke();
    });
    // The front itself: a wide glow, a bright body, a white-hot core.
    line(0, 0);
    g.lineJoin = "round";
    g.strokeStyle = rgba(ENERGY, 0.14 * all * flick);
    g.lineWidth = tile * 0.24;
    g.stroke();
    g.strokeStyle = rgba(ENERGY, 0.45 * all * flick);
    g.lineWidth = tile * 0.045;
    g.stroke();
    g.strokeStyle = `rgba(255,255,255,${(0.95 * all * flick).toFixed(3)})`;
    g.lineWidth = 1.8;
    g.stroke();
    // Filaments crackle off the front, new every 0.045 s.
    const tick = Math.floor(t / 0.045);
    const rnd = seq(tick * 97 + 3);
    for (let j = 0; j < 14; j++) {
      const v = v0 + (v1 - v0) * rnd();
      let s0 = mid + wob(v, t);
      let vv = v;
      g.beginPath();
      g.moveTo(...at(s0, vv));
      const dir = rnd() < 0.7 ? -1 : 1;
      for (let k = 0; k < 4; k++) {
        s0 += dir * sh.band * (0.03 + 0.06 * rnd());
        vv += (rnd() - 0.5) * tile * 0.3;
        g.lineTo(...at(s0, vv));
      }
      g.strokeStyle = rgba(ENERGY, 0.35 * all);
      g.lineWidth = 2.5;
      g.stroke();
      g.strokeStyle = `rgba(255,255,255,${(0.75 * all).toFixed(3)})`;
      g.lineWidth = 0.9;
      g.stroke();
    }
    // Particles ride the front, flowing along it and flickering: the front is made of them.
    for (const [i, p] of RIDE.entries()) {
      const v = v0 + (v1 - v0) * ((((p.v + p.flow * t) % 1) + 1) % 1);
      const [x, y] = at(mid + wob(v, t) + p.off * sh.band * 0.06, v);
      const r = tile * 0.06 * p.size * (0.7 + 0.3 * Math.sin(t * p.fq + i));
      g.globalAlpha = Math.min(1, all * (0.55 + 0.45 * Math.sin(t * p.fq * 1.7 + i * 2)));
      g.drawImage(dot(i % 3 ? ENERGY : "255 255 255"), x - r, y - r, 2 * r, 2 * r);
    }
    g.globalAlpha = 1;
  }
  // The spray of particles the front throws off: a few run ahead and slow, most are left behind to fade.
  if (t >= WIN.wave[0] && t <= WIN.wave[1] + 1.4) {
    const dur = WIN.wave[1] - WIN.wave[0];
    for (const p of SPRAY) {
      const tb = WIN.wave[0] + p.born * dur;
      const age = t - tb;
      if (age < 0 || age > p.life) continue;
      const v = v0 + (v1 - v0) * p.v;
      const s0 = shineAt(sh, tb) + wob(v, tb) + sh.band * p.kick * (1 - Math.exp(-age * 4));
      const [x, y] = at(s0, v + p.drift * tile * age);
      const a = (1 - age / p.life) ** 1.3 * all;
      const r = tile * 0.038 * p.size * (1 - 0.4 * (age / p.life));
      g.globalAlpha = Math.min(1, a);
      g.drawImage(dot(p.c === 0 ? "255 255 255" : p.c === 1 ? ENERGY : VIOLET), x - r, y - r, 2 * r, 2 * r);
    }
    g.globalAlpha = 1;
  }
  // Each sector's edge is traced by energy from the side the front reaches first, both ways round to the
  // far side, throwing off sparks as it runs; then the edge fades.
  const entry = (((Math.atan2(-sh.uy, -sh.ux) * 180) / Math.PI + 30) / 60 + 6) % 6;
  const R = tile * 0.45;
  const onHex = (cx: number, cy: number, f: number): [number, number] => {
    const ff = ((f % 6) + 6) % 6;
    const i = Math.floor(ff);
    const a = (Math.PI / 180) * (60 * i - 30);
    const b = (Math.PI / 180) * (60 * (i + 1) - 30);
    const u = ff - i;
    return [cx + R * ((1 - u) * Math.cos(a) + u * Math.cos(b)), cy + R * ((1 - u) * Math.sin(a) + u * Math.sin(b))];
  };
  geo.sectors.forEach(([, sx, sy], si) => {
    const age = t - arrival(sh, sx, sy);
    if (age < 0 || age > 1.6) return;
    const cx = fx + sx;
    const cy = fy + sy;
    const q = easeOut(Math.min(1, age / 0.32));
    const k = (age < 0.32 ? 1 : Math.exp(-(age - 0.32) / 0.22)) * all;
    if (k > 0.02) {
      for (const side of [-1, 1]) {
        g.beginPath();
        const n = 12;
        for (let i = 0; i <= n; i++) {
          const [x, y] = onHex(cx, cy, entry + side * 3 * q * (i / n));
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.strokeStyle = rgba(ENERGY, 0.22 * k);
        g.lineWidth = Math.max(2.5, tile * 0.035);
        g.stroke();
        g.strokeStyle = `rgba(255,255,255,${(0.7 * k).toFixed(3)})`;
        g.lineWidth = 1;
        g.stroke();
        if (q < 1) {
          const [hx, hy] = onHex(cx, cy, entry + side * 3 * q);
          const hr = tile * 0.09;
          g.globalAlpha = all;
          g.drawImage(dot("255 255 255"), hx - hr, hy - hr, 2 * hr, 2 * hr);
          g.globalAlpha = 1;
        }
      }
    }
    // Sparks thrown off the edge where the energy passes.
    const rr = SECTOR_SPARKS[si % SECTOR_SPARKS.length]!;
    for (const sp of rr) {
      const born = 0.32 * sp.along;
      const sa = age - born;
      if (sa < 0 || sa > sp.life) continue;
      const [ex, ey] = onHex(cx, cy, entry + sp.side * 3 * sp.along);
      const dx = ex - cx;
      const dy = ey - cy;
      const dl = Math.hypot(dx, dy) || 1;
      const d = tile * sp.speed * (1 - Math.exp(-sa * 5)) / 5;
      const x = ex + (dx / dl) * d + (-dy / dl) * d * sp.swirl;
      const y = ey + (dy / dl) * d + (dx / dl) * d * sp.swirl - tile * 0.15 * sa;
      const a = (1 - sa / sp.life) * all;
      const r = tile * 0.035 * sp.size;
      g.globalAlpha = Math.min(1, a);
      g.drawImage(dot(sp.white ? "255 255 255" : ENERGY), x - r, y - r, 2 * r, 2 * r);
    }
    g.globalAlpha = 1;
  });
  g.restore();

  // Act 3: light streaks out from the banner as it lands; a spark burst as each badge drops in.
  g.save();
  g.globalCompositeOperation = "lighter";
  const ls = span(t, [WIN.slam[1], WIN.slam[1] + 0.4]);
  if (ls > 0 && ls < 1 && bandBox && bandBox.height > 0) {
    const reachX = (fw / 2) * easeOut(ls);
    for (const dir of [-1, 1]) {
      const x0 = fx + fw / 2;
      const grd = g.createLinearGradient(x0, 0, x0 + dir * reachX, 0);
      grd.addColorStop(0, `rgba(255,255,255,${(0.9 * (1 - ls)).toFixed(3)})`);
      grd.addColorStop(1, rgba(P, 0));
      g.strokeStyle = grd;
      g.lineWidth = 3;
      for (const y of [bandBox.top, bandBox.bottom]) {
        g.beginPath();
        g.moveTo(x0, y);
        g.lineTo(x0 + dir * reachX, y);
        g.stroke();
      }
    }
  }
  badges.forEach((b, i) => {
    const at = WIN.badgesAt + i * WIN.badgeStep + WIN.badgeFall;
    const u = span(t, [at, at + 0.45]);
    if (u <= 0 || u >= 1 || b.width < 1) return;
    const x = b.left + b.width / 2;
    const y = b.top + b.height * 0.8;
    for (let j = 0; j < 8; j++) {
      const a = Math.PI + (j / 7) * Math.PI;
      const r0 = b.width * (0.3 + 0.9 * easeOut(u));
      g.fillStyle = j % 2 ? `rgba(255,214,120,${(1 - u).toFixed(3)})` : `rgba(201,166,255,${(1 - u).toFixed(3)})`;
      g.beginPath();
      g.arc(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * 0.6, 1.8 * (1 - u) + 0.6, 0, Math.PI * 2);
      g.fill();
    }
  });
  // Act 4: sparks drift up over the Field.
  for (const s of DRIFT) {
    const age = t - s.born;
    if (age < 0 || age > s.life) continue;
    const u = age / s.life;
    const x = fx + fw * s.x + Math.sin(s.wob + age * 2.2) * tile * 0.12;
    const y = fy + fh * (0.82 - s.rise * u * 2);
    g.fillStyle = s.gold ? `rgba(255,210,120,${(Math.sin(Math.PI * u) * all).toFixed(3)})` : rgba(P, Math.sin(Math.PI * u) * all);
    g.beginPath();
    g.arc(x, y, s.size, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** Each win's length, acts (as the browser check reads them) and how much of it shows (the cross-fade). */
const PIECE_TIMES: Record<string, { total: number; out: readonly [number, number]; act: (t: number) => number }> = {
  missionComplete: { total: WIN.total, out: WIN.out, act: (t) => (t < WIN.wave[0] ? 1 : t < WIN.slam[0] ? 2 : t < 3.8 ? 3 : 4) },
  perimeterSweep: { total: SWEEP.total, out: SWEEP.out, act: (t) => (t < SWEEP.wave[0] ? 1 : t < SWEEP.slam[0] ? 2 : t < SWEEP.embers ? 3 : 4) },
  sectorFlip: { total: FLIP.total, out: FLIP.out, act: (t) => (t < FLIP.flips[0] ? 1 : t < FLIP.card[0] ? 2 : t < 4.2 ? 3 : 4) },
  chainSurge: { total: SURGE.total, out: SURGE.out, act: (t) => (t < SURGE.drop[1] ? 1 : t < SURGE.pulse[0] ? 2 : t < SURGE.crumble ? 3 : 4) },
  beaconSpiral: { total: BEACON.total, out: BEACON.out, act: (t) => (t < BEACON.strikes[0] ? 1 : t < BEACON.gather[0] ? 2 : t < BEACON.fade ? 3 : 4) },
  resonance: { total: RESONANCE.total, out: RESONANCE.out, act: (t) => (t < RESONANCE.splash ? 1 : t < RESONANCE.ring[0] ? 2 : t < RESONANCE.fade ? 3 : 4) },
  murmuration: { total: MURMUR.total, out: MURMUR.out, act: (t) => (t < MURMUR.gather ? 1 : t < MURMUR.form[0] ? 2 : t < MURMUR.burst ? 3 : 4) },
  singularity: { total: SINGULAR.total, out: SINGULAR.out, act: (t) => (t < SINGULAR.pull[0] ? 1 : t < SINGULAR.nova ? 2 : t < SINGULAR.embers ? 3 : 4) },
  aurora: { total: AURORA.total, out: AURORA.out, act: (t) => (t < AURORA.rise[1] ? 1 : t < AURORA.gather[0] + 0.2 ? 2 : t < AURORA.fade ? 3 : 4) },
  circuitTrace: { total: CIRCUIT.total, out: CIRCUIT.out, act: (t) => (t < CIRCUIT.drop[1] ? 1 : t < CIRCUIT.surge[0] + 0.25 ? 2 : t < CIRCUIT.cool ? 3 : 4) },
  armillary: { total: ARMILLARY.total, out: ARMILLARY.out, act: (t) => (t < ARMILLARY.spin[0] ? 1 : t < ARMILLARY.align[0] ? 2 : t < ARMILLARY.release ? 3 : 4) },
  flyover: { total: FLYOVER.total, out: FLYOVER.out, act: (t) => (t < FLYOVER.pass ? 1 : t < FLYOVER.boom ? 2 : t < FLYOVER.settle ? 3 : 4) },
};

export function MissionWin({ show, onHold, onShake, onDone, killOn }: MissionWinProps) {
  const first = show.piece.id.replace(FIRST, "");
  const id = PIECE_TIMES[first] ? first : "missionComplete";
  // The high-detail film (hd/win.ts, designer 2026-12-25); `<id>-first`, and any device that cannot draw it, gets the first version.
  const film = show.piece.id.endsWith(FIRST) ? undefined : WIN_FILMS[id];
  const player = useRef<WinPlayer | undefined>(undefined);
  const T0 = PIECE_TIMES[id]!;
  // The speed and motion settings as they were when it began.
  const still = useRef(isStill() || speedFactor() === 0).current;
  const speed = useRef(speedFactor() || 1).current;
  const [phase, setPhase] = useState<"wait" | "fly" | "play">("wait");
  const [act, setAct] = useState(0);
  const [acts, setActs] = useState("");
  const [hd, setHd] = useState(false);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | undefined>();
  const cv = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const sub = useRef<HTMLDivElement>(null);
  const badgeRow = useRef<HTMLDivElement>(null);
  const cbs = useRef({ onHold, onShake, onDone });
  cbs.current = { onHold, onShake, onDone };
  // When the kill began (both in one answer).
  const killAt = useRef<number | undefined>(undefined);
  if (killOn && killAt.current === undefined) killAt.current = performance.now();

  useEffect(() => {
    let raf = 0;
    let stage: "wait" | "fly" | "play" | "done" = "wait";
    const born = performance.now();
    let flyEnd = 0;
    let holdOff = 0;
    let released = false;
    let landed = false;
    let t0 = 0;
    let geo: Geo | undefined;
    let frames = 0;
    let shownAct = 0;
    let lastT = -1;
    let q = 1;
    // Sector Flip: when each sector flips, and the ones with no plate (Cleared).
    let starts = new Map<string, number>();
    // Chain Surge: the surge's leaps; Beacon Spiral: the beams, in their order.
    let leaps: Leap[] = [];
    let beams: Strike[] = [];
    // Resonance: the ripples and the lattice; Murmuration: the flock's way.
    let ripples: Ripples | undefined;
    let lattice: [number, number, number, number][] = [];
    let flight: Flight | undefined;
    // Armillary: when each sector is first touched by a ring.
    let touched = new Map<string, number>();
    // Circuit Trace: the board as a circuit.
    let circuit: Circuit | undefined;
    // Flyover: the Flagship's way over the board.
    let fly: FlyPlan | undefined;
    // The high-detail film's stage gets ready while the Field and the Trophies finish; `undefined`: not this time.
    let use3d = !!film && !still;
    let asked = 0;
    const ready = (now: number): boolean => {
      if (!use3d) return true;
      asked ||= now;
      const r = winStageReady();
      if (r === undefined || (!r && now - asked > 6000 && readPref("aphelion5.softgl") !== "1")) use3d = false;
      return r === true || !use3d;
    };
    let T = T0;
    const flat = new Set(Object.entries(show.state.field).filter(([, st]) => st.length === 0).map(([k]) => k));
    cbs.current.onHold(still ? 0 : show.fresh);
    // The Mission bar glows gold once the win has gone through it (on <html>: React rewrites the bar's own classes).
    const won = (on: boolean) => {
      if (on) document.documentElement.dataset.cbWon = "1";
      else delete document.documentElement.dataset.cbWon;
    };
    const tNow = (at: number) => ((at - t0) / 1000) * speed;
    // How much the Field is dimmed at time t (0-1).
    const [dimSpan, dimTo] =
      id === "perimeterSweep"
        ? [SWEEP.dim, SWEEP.dimTo]
        : id === "sectorFlip"
          ? [FLIP.dim, FLIP.dimTo]
          : id === "chainSurge"
            ? [SURGE.dim, SURGE.dimTo]
            : id === "beaconSpiral"
              ? [BEACON.dim, BEACON.dimTo]
              : id === "resonance"
                ? [RESONANCE.dim, RESONANCE.dimTo]
                : id === "murmuration"
                  ? [MURMUR.dim, MURMUR.dimTo]
                  : id === "singularity"
                    ? [SINGULAR.dim, SINGULAR.dimTo]
                    : id === "armillary"
                      ? [ARMILLARY.dim, ARMILLARY.dimTo]
                      : id === "aurora"
                        ? [AURORA.dim, AURORA.dimTo]
                        : id === "circuitTrace"
                          ? [CIRCUIT.dim, CIRCUIT.dimTo]
                          : id === "flyover"
                            ? [FLYOVER.dim, FLYOVER.dimTo]
                            : [WIN.dim, 0.34];
    const dimAt = (t: number) => {
      if (still) return dimTo * Math.max(0, Math.min(1, t / 0.15, (STILL - t) / 0.15));
      return dimTo * easeOut(span(t, dimSpan)) * (1 - span(t, T.out));
    };

    const startPlay = (now: number) => {
      stage = "play";
      t0 = now;
      setPhase("play");
      geo = measure(show);
      if (use3d && film) {
        const p = startWin(film, show.from);
        try {
          p?.frame(0);
          player.current = p;
        } catch {
          player.current = undefined;
        }
        if (player.current) {
          setHd(true);
          setBox({ x: 0, y: 0, w: window.innerWidth, h: window.innerHeight });
          T = { total: film.total, out: [film.total - 0.3, film.total], act: (t) => 1 + film.acts.filter((a) => t >= a).length };
          B = { slam: [film.slam - 0.22, film.slam], sub: [film.slam + 0.06, film.slam + 0.36], badgesAt: film.slam + 0.3, badgeStep: 0.1, badgeFall: 0.22 };
          // Its clock starts after its first picture (the slowest one).
          t0 = performance.now();
          return;
        }
      }
      if (geo) {
        const r = geo;
        setBox({ x: r.fx, y: r.fy, w: r.fw, h: r.fh });
        const at = new Map(r.sectors.map(([k, x, y]) => [k, [x, y] as const]));
        starts = flipStarts(r.sectors, r.tile, show.from ? at.get(show.from) : undefined);
        leaps = surgeTree(r.sectors, r.tile, r.ox, r.oy);
        beams = spiralOrder(r.sectors, r.tile);
        const leapAt = new Map(leaps.map((l) => [l.key, l.at]));
        const beamAt = new Map(beams.map((b) => [b.key, b.at]));
        const rp = ripplesOf(r.sectors, r.tile, r.ox, r.oy);
        ripples = rp;
        lattice = latticeOf(r.sectors, r.tile);
        const fl = flightOf(r.sectors, r.ox, r.oy);
        flight = fl;
        const stopOf = new Map(fl.stops.map(([k], i) => [k, i]));
        if (id === "armillary") touched = armillaryPlan(r.sectors, r.fw, r.fh, r.tile);
        const cc = id === "circuitTrace" ? circuitOf(r.sectors, r.fw, r.tile) : undefined;
        circuit = cc;
        const fp = id === "flyover" ? flyPlanOf(r, window.innerWidth, window.innerHeight) : undefined;
        fly = fp;
        const closeOf = new Map(cc?.sectors.map((x) => [x.key, x.closes]) ?? []);
        const reach = Math.max(r.tile, ...r.sectors.map(([, x, y]) => Math.hypot(x - r.fw / 2, y - r.fh / 2)));
        // The units move as the win passes (nothing moves in the still picture).
        const tau = new Map(r.sectors.map(([k, x, y]) => [k, arrival(r.shine, x, y)]));
        const move = (key: string, t: number): ReturnType<Shake> => {
          if (still) return undefined;
          if (id === "perimeterSweep") {
            const p = at.get(key);
            return p ? recoil(r, p[0], p[1], t) : undefined;
          }
          if (id === "resonance") {
            const p = at.get(key);
            return p ? resonanceLook(rp, p[0], p[1], t) : undefined;
          }
          if (id === "murmuration") {
            const i = stopOf.get(key);
            return i === undefined ? undefined : murmurLook(fl, i, t, r.tile);
          }
          if (id === "singularity") {
            const p = at.get(key);
            return p ? singularityLook(r.fw / 2, r.fh / 2, p[0], p[1], reach, t, r.tile) : undefined;
          }
          if (id === "aurora") {
            const p = at.get(key);
            return p ? auroraLook(r.fw, r.fh, p[0], p[1], t, r.tile) : undefined;
          }
          if (id === "circuitTrace") {
            const c = closeOf.get(key);
            return c === undefined ? undefined : circuitLook(c, t, r.tile);
          }
          if (id === "armillary") {
            const p = at.get(key);
            return p ? armillaryLook(r.fw, r.fh, p[0], p[1], t, r.tile) : undefined;
          }
          if (id === "flyover") return fp ? flyoverLook(fp, key, t, r.tile) : undefined;
          if (id === "chainSurge") return surgeLook(t - (leapAt.get(key) ?? Infinity), r.tile);
          if (id === "beaconSpiral") return beaconLook(t - (beamAt.get(key) ?? Infinity), t, r.tile);
          if (id === "sectorFlip") return flipLook(t, flat.has(key) ? undefined : starts.get(key), r.tile, boardJolt(t, starts.values(), r.tile));
          const age = t - (tau.get(key) ?? Infinity);
          if (!(age >= 0 && age < 0.6)) return undefined;
          const A = r.tile * 0.06 * Math.exp(-age / 0.2);
          return { dx: A * Math.sin(age * 70), dy: A * 0.35 * Math.sin(age * 53 + 1) };
        };
        // The Field dims (Perimeter Sweep by about 35%): its own tiles fade a little towards its black, so
        // nothing laid over the page can miss it; the lifted plates of Sector Flip stay bright.
        cbs.current.onShake((key, when) => {
          const t = still ? ((when - t0) / 1000) : tNow(when);
          const o = move(key, t);
          const d = dimAt(t);
          if (d <= 0.001) return o;
          const lifted = o?.z !== undefined;
          return { dx: 0, dy: 0, ...o, alpha: (o?.alpha ?? 1) * (lifted ? 1 : 1 - d) };
        });
      }
      if (still) {
        if (id === "perimeterSweep") onVictoryBannerSlam();
        else if (id === "sectorFlip") onAltWinDebrief();
        else playMissionComplete();
        won(true);
      }
    };

    const badgeEls = () => (badgeRow.current ? ([...badgeRow.current.children] as HTMLElement[]) : []);

    // One banner for every win (designer 2026-11-21: the standard Mission Complete banner), each on its own timing.
    let B: { slam: readonly [number, number]; sub: readonly [number, number]; badgesAt: number; badgeStep: number; badgeFall: number } =
      id === "perimeterSweep"
        ? { slam: SWEEP.slam, sub: SWEEP.sub, badgesAt: SWEEP.badgesAt, badgeStep: SWEEP.badgeStep, badgeFall: SWEEP.badgeFall }
        : id === "sectorFlip"
          ? { slam: FLIP.card, sub: FLIP.sub, badgesAt: FLIP.badgesAt, badgeStep: FLIP.badgeStep, badgeFall: FLIP.badgeFall }
          : id === "chainSurge"
            ? { slam: SURGE.slam, sub: SURGE.sub, badgesAt: SURGE.badgesAt, badgeStep: SURGE.badgeStep, badgeFall: SURGE.badgeFall }
            : id === "beaconSpiral"
              ? { slam: BEACON.slam, sub: BEACON.sub, badgesAt: BEACON.badgesAt, badgeStep: BEACON.badgeStep, badgeFall: BEACON.badgeFall }
              : id === "resonance"
                ? { slam: RESONANCE.slam, sub: RESONANCE.sub, badgesAt: RESONANCE.badgesAt, badgeStep: RESONANCE.badgeStep, badgeFall: RESONANCE.badgeFall }
                : id === "murmuration"
                  ? { slam: MURMUR.slam, sub: MURMUR.sub, badgesAt: MURMUR.badgesAt, badgeStep: MURMUR.badgeStep, badgeFall: MURMUR.badgeFall }
                  : id === "singularity"
                    ? { slam: SINGULAR.slam, sub: SINGULAR.sub, badgesAt: SINGULAR.badgesAt, badgeStep: SINGULAR.badgeStep, badgeFall: SINGULAR.badgeFall }
                    : id === "armillary"
                      ? { slam: ARMILLARY.slam, sub: ARMILLARY.sub, badgesAt: ARMILLARY.badgesAt, badgeStep: ARMILLARY.badgeStep, badgeFall: ARMILLARY.badgeFall }
                      : id === "aurora"
                        ? { slam: AURORA.slam, sub: AURORA.sub, badgesAt: AURORA.badgesAt, badgeStep: AURORA.badgeStep, badgeFall: AURORA.badgeFall }
                        : id === "circuitTrace"
                          ? { slam: CIRCUIT.slam, sub: CIRCUIT.sub, badgesAt: CIRCUIT.badgesAt, badgeStep: CIRCUIT.badgeStep, badgeFall: CIRCUIT.badgeFall }
                          : id === "flyover"
                            ? { slam: FLYOVER.slam, sub: FLYOVER.sub, badgesAt: FLYOVER.badgesAt, badgeStep: FLYOVER.badgeStep, badgeFall: FLYOVER.badgeFall }
                            : { slam: WIN.slam, sub: WIN.sub, badgesAt: WIN.badgesAt, badgeStep: WIN.badgeStep, badgeFall: WIN.badgeFall };
    const B0 = B;
    const styleBanner = (t: number) => {
      const s = still ? 1 : span(t, B.slam);
      if (band.current) {
        const jolt = !still && t > B.slam[1] && t < B.slam[1] + 0.3 ? Math.sin((t - B.slam[1]) * 60) * 4 * (1 - (t - B.slam[1]) / 0.3) : 0;
        band.current.style.opacity = String(s);
        band.current.style.transform = `translateY(${jolt.toFixed(2)}px)`;
      }
      if (title.current) title.current.style.transform = `scale(${(2.3 - 1.3 * (1 - (1 - s) ** 4)).toFixed(4)})`;
      if (flash.current) flash.current.style.opacity = still ? "0" : String(t >= B.slam[1] ? Math.max(0, 1 - (t - B.slam[1]) / 0.32) : 0);
      const sb = still ? 1 : easeOut(span(t, B.sub));
      if (sub.current) {
        sub.current.style.opacity = String(sb);
        sub.current.style.transform = `translateY(${((1 - sb) * 10).toFixed(2)}px)`;
      }
      badgeEls().forEach((e, i) => {
        const at = B.badgesAt + i * B.badgeStep;
        const u = still ? 1 : span(t, [at, at + B.badgeFall]);
        e.style.opacity = String(still ? 1 : Math.min(1, u * 4));
        e.style.transform = `translateY(${(-38 * (1 - easeOutBack(u))).toFixed(2)}px)`;
      });
    };

    const style = (t: number, fade: number) => {
      const out = still ? 1 - fade : span(t, T.out);
      if (root.current) root.current.style.opacity = String(1 - out);
      styleBanner(t);
    };

    /** The sounds and the gold bar, as the time crosses their moments. */
    const cues = (t: number) => {
      const crossed = (at: number) => lastT < at && t >= at;
      if (player.current && film) {
        if (crossed(film.gold)) won(true);
        if (crossed(film.slam)) playMissionComplete();
        if (crossed(film.total - 0.3)) onUpgradeSheetOpen();
        return;
      }
      const n = geo?.cells.length ?? 1;
      if (id === "perimeterSweep") {
        for (let i = 0; i < n; i++) if (crossed(cellAt(i, n))) onTrophyCellIgnite(i, n);
        if (crossed(burstAt(n))) (onMissionBarBurst(), won(true));
        if (crossed(SWEEP.wave[0])) onVictoryWave();
        if (crossed(SWEEP.slam[1])) onVictoryBannerSlam();
        const m = show.badges.length;
        for (let i = 0; i < m; i++) if (crossed(SWEEP.badgesAt + i * SWEEP.badgeStep + SWEEP.badgeFall)) onBadgeDrop(i, m);
        if (crossed(SWEEP.out[0])) onUpgradeSheetOpen();
      } else if (id === "sectorFlip") {
        const step = n > 1 ? Math.min(FLIP.cellStep, FLIP.cellsIn / (n - 1)) : 0;
        if (crossed(FLIP.cellsAt + (n - 1) * step + FLIP.lockAfter)) (onAltWinTrophyLock(), won(true));
        const list = [...starts.entries()].filter(([k]) => !flat.has(k)).sort((x, y) => x[1] - y[1]);
        list.forEach(([, st], i) => {
          if (crossed(st)) onSectorLift(i, list.length);
          if (crossed(st + FLIP.slamAt)) onSectorSlam(i, list.length);
        });
        if (crossed(FLIP.card[0])) onAltWinDebrief();
        if (crossed(FLIP.out[0])) onUpgradeSheetOpen();
      } else if (id === "chainSurge") {
        if (crossed(SURGE.drop[1])) onSurgeStrike();
        const m = leaps.length;
        leaps.forEach((l, i) => i > 0 && crossed(l.at) && onSurgeLeap(i, m));
        if (crossed(SURGE.uplink[1])) (onSurgeUplink(), won(true));
        if (crossed(SURGE.slam[1])) playMissionComplete();
        if (crossed(SURGE.out[0])) onUpgradeSheetOpen();
      } else if (id === "beaconSpiral") {
        beams.forEach((b) => crossed(b.at) && onBeaconStrike(b.index, beams.length));
        if (crossed(BEACON.pillar)) (onBeaconPillar(), won(true));
        if (crossed(BEACON.slam[1])) playMissionComplete();
        if (crossed(BEACON.out[0])) onUpgradeSheetOpen();
      } else if (id === "resonance") {
        if (crossed(RESONANCE.drop[0])) onResonanceDrop();
        if (crossed(RESONANCE.splash)) onResonanceSplash(0);
        if (crossed(RESONANCE.echoAt)) onResonanceSplash(1);
        beatTimes().forEach((b, i, l) => crossed(b) && onResonancePulse(i, l.length));
        if (crossed(RESONANCE.lock)) (onResonanceLock(), won(true));
        if (crossed(RESONANCE.slam[1])) playMissionComplete();
        if (crossed(RESONANCE.out[0])) onUpgradeSheetOpen();
      } else if (id === "murmuration") {
        if (crossed(MURMUR.cellsAt)) onSwarmRelease();
        const list = flight?.at ?? [];
        list.forEach((a, i) => i > 0 && crossed(a) && onSwarmClaim(i, list.length));
        if (crossed(MURMUR.flare)) (onSwarmForm(), won(true));
        if (crossed(MURMUR.slam[1])) playMissionComplete();
        if (crossed(MURMUR.burst)) onSwarmBurst();
        if (crossed(MURMUR.out[0])) onUpgradeSheetOpen();
      } else if (id === "singularity") {
        for (let i = 0; i < n; i++) if (crossed(SINGULAR.cellsAt + i * (n > 1 ? Math.min(SINGULAR.cellStep, SINGULAR.cellsIn / (n - 1)) : 0))) onSingularityFeed(i, n);
        if (crossed(SINGULAR.pull[0])) onSingularityPull();
        if (crossed(SINGULAR.nova)) (onSingularityNova(), won(true));
        if (crossed(SINGULAR.slam[1])) playMissionComplete();
        if (crossed(SINGULAR.out[0])) onUpgradeSheetOpen();
      } else if (id === "armillary") {
        ARMILLARY.launch.forEach((a, i) => crossed(a) && onArmillaryLaunch(i, 3));
        if (crossed(ARMILLARY.spin[0])) onArmillarySpin();
        if (crossed(ARMILLARY.lock)) (onArmillaryLock(), won(true));
        if (crossed(ARMILLARY.slam[1])) playMissionComplete();
        if (crossed(ARMILLARY.out[0])) onUpgradeSheetOpen();
      } else if (id === "aurora") {
        if (crossed(AURORA.rise[0])) onAuroraRise();
        AURORA.curtains.forEach((a, i) => crossed(a) && onAuroraCurtain(i, 3));
        if (crossed(AURORA.crown)) (onAuroraCrown(), won(true));
        if (crossed(AURORA.slam[1])) playMissionComplete();
        if (crossed(AURORA.out[0])) onUpgradeSheetOpen();
      } else if (id === "circuitTrace") {
        if (crossed(CIRCUIT.drop[1])) onCircuitEntry();
        const list = (circuit?.sectors.map((x) => x.closes) ?? []).sort((x, y) => x - y);
        list.forEach((a, i) => crossed(a) && onCircuitPower(i, list.length));
        if (crossed(CIRCUIT.lock)) (onCircuitLock(), won(true));
        if (crossed(CIRCUIT.slam[1])) playMissionComplete();
        if (crossed(CIRCUIT.out[0])) onUpgradeSheetOpen();
      } else if (id === "flyover") {
        if (crossed(FLYOVER.approach[0])) onFlyoverApproach();
        if (crossed(FLYOVER.pass)) onFlyoverPass();
        const v = fly?.volleys ?? [];
        v.forEach((a, i) => crossed(a) && onFlyoverSalute(i, v.length));
        if (crossed(FLYOVER.boom)) onFlyoverBoom();
        if (crossed(FLYOVER.bar)) (onFlyoverBar(), won(true));
        if (crossed(FLYOVER.slam[1])) playMissionComplete();
        if (crossed(FLYOVER.out[0])) onUpgradeSheetOpen();
      } else {
        if (crossed(WIN.wave[0])) playWinSweep();
        if (crossed(WIN.slam[1])) playMissionComplete();
        const lastCell = WIN.cellsAt + Math.max(0, n - 1) * WIN.cellStep + WIN.burstAfter;
        if (crossed(lastCell)) won(true);
      }
    };

    // The tilted board (a Feature) lies flat for the whole win: every win starts from the flat board.
    const lean = holdFlat();
    const loop = (now: number) => {
      const lying = isFlat() || now - born > 3000;
      const isReady = stage === "play" || ready(now);
      const busy = scope().querySelector(".field")?.getAttribute("data-anim") === "1";
      if (stage === "wait") {
        // The Field's own animations of this answer first. Both in one answer: the Trophy flies as the kill's
        // camera pulls out (most of the way back first: the chip leaves from the sector's place on the whole Field).
        const back = hdBackAt ?? (KILL_TIMES[(show.kill ?? "").replace(FIRST, "")] ?? KILL_TIMES.alphaDown!).back[0];
        const pullOut = killAt.current !== undefined && now >= killAt.current + ((back + 0.5) * 1000) / speed;
        if (lying && now - born > 120 && (!busy || (pullOut && !still)) && (isReady || (!still && show.flights))) {
          if (!still && show.flights) {
            stage = "fly";
            setPhase("fly");
            trophyFlights(show.before, show.state);
            const n = Math.max(1, Math.min(8, show.fresh || 1));
            flyEnd = now + (FLY.wait + FLY.flight + FLY.apart * (n - 1)) * 1000 + 60;
            // The cell pops in as the chip lands (the Mission bar's own pop waits 0.35 s).
            holdOff = flyEnd - 410;
          } else {
            cbs.current.onHold(0);
            startPlay(now);
          }
        }
      } else if (stage === "fly") {
        if (!released && now >= holdOff) {
          released = true;
          cbs.current.onHold(0);
        }
        if (!landed && now >= flyEnd - 60) {
          landed = true;
          playTrophyLand();
        }
        if (now >= flyEnd && !busy && isReady) startPlay(now);
      }
      if (stage === "play") {
        q = keepUp(now);
        const held = player.current ? Number(readPref(HOLD)) || 0 : 0;
        const t = held > 0 ? held : (Math.max(0, now - t0) / 1000) * (still ? 1 : speed);
        const total = still ? STILL : T.total;
        const fade = still ? Math.min(1, t / 0.15, (total - t) / 0.15) : 1;
        if (frames++ % 30 === 0) geo = measure(show) ?? geo;
        const c = cv.current;
        const g = player.current ? undefined : c?.getContext("2d");
        if (player.current) {
          try {
            player.current.frame(t);
          } catch {
            // It failed on the way: the first version from its start.
            player.current = undefined;
            use3d = false;
            setHd(false);
            T = T0;
            B = B0;
            lastT = -1;
            startPlay(now);
          }
        } else if (c && g && geo) {
          const k = Math.min(2, window.devicePixelRatio || 1);
          const w = Math.round(window.innerWidth * k);
          const h = Math.round(window.innerHeight * k);
          if (c.width !== w || c.height !== h) {
            c.width = w;
            c.height = h;
          }
          g.setTransform(k, 0, 0, k, 0, 0);
          g.clearRect(0, 0, window.innerWidth, window.innerHeight);
          const badges = badgeEls().map((e) => e.getBoundingClientRect());
          const all = 1 - (still ? 1 - fade : span(t, T.out));
          if (id === "perimeterSweep") paintSweep(g, geo, t, still, all, q, badges);
          else if (id === "sectorFlip") paintFlip(g, geo, t, still, all, q, starts, flat);
          else if (id === "chainSurge") paintSurge(g, geo, t, still, all, q, leaps);
          else if (id === "beaconSpiral") paintBeacon(g, geo, t, still, all, q, beams);
          else if (id === "resonance" && ripples) paintResonance(g, geo, t, still, all, q, ripples, lattice);
          else if (id === "murmuration" && flight) paintMurmuration(g, geo, t, still, all, q, flight);
          else if (id === "singularity") paintSingularity(g, geo, t, still, all, q);
          else if (id === "armillary") paintArmillary(g, geo, t, still, all, q, touched);
          else if (id === "aurora") paintAurora(g, geo, t, still, all, q);
          else if (id === "circuitTrace" && circuit) paintCircuit(g, geo, t, still, all, q, circuit);
          else if (id === "flyover" && fly) paintFlyover(g, geo, t, still, all, q, fly, k);
          else paint(g, geo, t, still, fade, badges, band.current?.getBoundingClientRect());
        }
        style(t, fade);
        if (!still) cues(t);
        lastT = t;
        const a = still ? 3 : T.act(t);
        if (a !== shownAct) {
          shownAct = a;
          setAct(a);
          // A slow frame may jump over a short act: record every act passed, in order.
          setActs((x) => {
            let y = x;
            for (let k = Number(y.slice(-1) || 0) + 1; k < a; k++) y += k;
            return y.endsWith(String(a)) ? y : y + a;
          });
        }
        if (t >= total) {
          stage = "done";
          // The film's last view fades away over whatever comes next.
          player.current?.end(450);
          player.current = undefined;
          cbs.current.onShake(undefined);
          cbs.current.onDone();
          return;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      lean();
      cancelAnimationFrame(raf);
      // Skipped with two taps.
      player.current?.end(250);
      player.current = undefined;
      cbs.current.onShake(undefined);
      cbs.current.onHold(0);
      won(false);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (typeof document === "undefined") return null;
  const fs = box ? Math.round(Math.max(20, Math.min(60, box.w / 14))) : 32;
  const bs = Math.round(Math.max(22, Math.min(46, fs * 0.9) * (show.badges.length > 7 ? 0.82 : 1)));
  const bh = Math.round(bs / (136 / 157));
  const urls = new Map<string, string | undefined>();
  const urlOf = (u: string) => (urls.has(u) ? urls.get(u) : (urls.set(u, glyphBadgeUrl(u)), urls.get(u)));
  const bandClass = "cb-band";
  return createPortal(
    <div ref={root} className={`cb-win${hd ? " hd" : ""}`} data-win={show.piece.id} data-kind={show.kind} data-phase={phase} data-act={act} data-acts={acts} data-still={still ? "1" : "0"} data-hd={hd ? "1" : "0"} data-from={show.from ?? ""} aria-live="polite" style={{ "--cb-acc": ENERGY } as React.CSSProperties}>
      <canvas ref={cv} className="cb-win-cv" />
      {box && phase === "play" && (
        <div className="cb-over" style={{ left: box.x, top: box.y, width: box.w, height: box.h }}>
          <div ref={band} className={bandClass} style={{ opacity: 0 }}>
            <div ref={flash} className="cb-flash" />
            <div ref={title} className="cb-title" style={{ fontSize: fs }}>
              Mission complete
            </div>
            <div className="cb-subwrap">
              <div ref={sub} className="cb-sub" style={{ fontSize: Math.round(fs * 0.36) }}>
                {show.sub}
              </div>
            </div>
            <div ref={badgeRow} className="cb-badges">
              {/* One badge per unit of the objective (a Salvage mission: its Power Nodes, then its Cleared sectors); an empty place for each not done (the Developer tool). */}
              {show.badges.map((b, i) => {
                const url = b.unit ? urlOf(b.unit) : undefined;
                const inner = !b.filled ? (
                  <i className="cb-badge-empty" style={{ width: bs, height: bh }} />
                ) : b.cleared ? (
                  <i className="cb-badge-cleared" style={{ width: bs, height: bh }} />
                ) : url ? (
                  <img src={url} alt="" width={bs} height={bh} />
                ) : (
                  <i className="cb-badge-dot" style={{ width: bs, height: bs }} />
                );
                return (
                  <span key={i} className="cb-badge" style={{ opacity: 0 }}>
                    {inner}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
