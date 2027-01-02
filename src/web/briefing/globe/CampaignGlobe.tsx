/**
 * The planet on the Campaign screen (designer 2027-01-02): the missions stand on it as beacons, joined by the road of
 * missions with light running along it. Choosing a mission (in the road, or its beacon) turns the planet to it and lays
 * its Field out on the ground. Drag to turn. Still with reduced motion; a plain dark planet where the graphics card
 * cannot draw the real one. The road of missions beneath is the same choice for the keyboard. Screen only.
 */

import { useEffect, useMemo, useRef, type PointerEvent } from "react";
import type { CampaignDatabase } from "../../../data/campaign.js";
import { filmOver, onUncovered } from "../../film/cover.js";
import { isStill } from "../../motion.js";
import { missionGroups } from "../missionText.js";
import { beaconHit } from "../particles.js";
import { briefStyle } from "../styles/index.js";
import { createPlanet, EXT, type Planet } from "./planet.js";
import { facing, fieldOn, missionSites, onRoad, roads, seen, turned, type V3 } from "./sites.js";

const GOLD = "255 206 110";
const STEPS = 20;
const WAKE = 1.5;
/** At rest it sways about this view, so the road always faces the player. */
const REST = { pitch: 0.16, sway: 0.34, speed: 0.17 };

export function CampaignGlobe({ campaign, focus, onPick }: { campaign: CampaignDatabase; focus: string | undefined; onPick: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useMemo(() => {
    const sites = missionSites(missionGroups(campaign));
    return { sites, links: roads(sites) };
  }, [campaign]);
  const live = useRef({ focus, since: 0, yaw: 0.5, pitch: REST.pitch, vy: 0, touched: -1e9, drag: undefined as undefined | { id: number; x: number; y: number; far: number }, spots: [] as { id: string; x: number; y: number }[], wake: () => {} });

  useEffect(() => {
    const v = live.current;
    v.focus = focus;
    v.since = performance.now();
    v.touched = -1e9;
    v.wake();
  }, [focus]);

  useEffect(() => {
    const el = box.current;
    const cv = canvas.current;
    const g = cv?.getContext("2d");
    if (!el || !cv || !g) return;
    const v = live.current;
    const acc = briefStyle().acc;
    const rgb = acc.split(" ").map(Number);
    let planet: Planet | undefined;
    let plain = false;
    try {
      planet = createPlanet();
    } catch {
      planet = undefined;
    }
    plain = !planet;
    let raf = 0;
    let slow = 0;
    let last = performance.now();
    let t = 0;
    let woke = -1;
    let inView = true;
    const fields = new Map(world.sites.map((s) => [s.id, fieldOn(s, campaign.missionById.get(s.id)!)]));

    const frame = (now: number): void => {
      raf = 0;
      if (!inView || filmOver()) return;
      const still = isStill();
      // Half the pictures while it only sways: calm on the battery.
      const busy = !!v.drag || now - v.since < 1600 || (woke >= 0 && t - woke < WAKE);
      if (!busy && !still && now - last < 30) return void (raf = requestAnimationFrame(frame));
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      t += dt;
      const site = world.sites.find((s) => s.id === v.focus);
      if (!v.drag && now - v.touched > 1800) {
        const to = site ? facing(site) : { yaw: still ? 0 : Math.sin(t * REST.speed) * REST.sway, pitch: REST.pitch };
        const k = still ? 1 : 1 - Math.exp(-dt * (site ? 3.4 : 1.6));
        v.yaw += Math.atan2(Math.sin(to.yaw - v.yaw), Math.cos(to.yaw - v.yaw)) * k;
        v.pitch += (to.pitch - v.pitch) * k;
        v.vy = 0;
      } else if (!v.drag) {
        v.yaw += v.vy * dt;
        v.vy *= Math.exp(-dt * 3);
      }
      const size = cv.clientWidth;
      if (size >= 8) {
        const zoom = cv.getBoundingClientRect().width / size || 1;
        const k = Math.min(2, (window.devicePixelRatio || 1) * zoom);
        const px = Math.round(size * k);
        if (cv.width !== px) cv.width = cv.height = px;
        g.setTransform(px / size, 0, 0, px / size, 0, 0);
        g.clearRect(0, 0, size, size);
        let wake = still ? 1 : woke < 0 ? 0 : Math.min(1, (t - woke) / WAKE);
        let drawn = plain;
        if (planet) {
          try {
            drawn = planet.draw(Math.min(900, px), v.yaw, v.pitch, still ? 20 : t, 1 - (1 - wake) ** 2, rgb);
            if (drawn) g.drawImage(planet.canvas, 0, 0, size, size);
          } catch (e) {
            console.warn("The planet cannot be drawn here; a plain one is shown.", e);
            planet = undefined;
            plain = drawn = true;
          }
        }
        if (drawn && woke < 0) {
          woke = t;
          el.dataset.globe = plain ? "plain" : "1";
        }
        if (drawn) {
          if (plain) plainPlanet(g, size, acc);
          if (still) wake = 1;
          overlay(g, size, still ? 0.6 : t, Math.max(0, (wake - 0.45) / 0.55), still ? 9 : (now - v.since) / 1000);
        }
      }
      if (still) slow = window.setTimeout(() => wakeUp(), 500);
      else raf = requestAnimationFrame(frame);
    };

    function overlay(c: CanvasRenderingContext2D, size: number, time: number, show: number, since: number): void {
      const R = size / 2 / EXT;
      const at = (p: V3): [number, number, V3] => {
        const q = turned(p, v.yaw, v.pitch);
        return [size / 2 + q[0] * R, size / 2 - q[1] * R, q];
      };
      c.save();
      c.globalCompositeOperation = "lighter";
      c.lineCap = "round";
      // The road: a soft sheath, a bright thread, and packets of light running to the next mission.
      for (const [a, b] of world.links) {
        const grown = Math.min(1, Math.max(0, show * (world.sites.length + 2) - a.step * 1.1));
        if (grown <= 0) continue;
        let prev = at(a.at);
        for (let i = 1; i <= STEPS * grown; i++) {
          const s = i / STEPS;
          const p = at(onRoad(a.at, b.at, s));
          const vis = Math.min(seen(p[2]), seen(prev[2]));
          if (vis > 0) {
            const run = (((time * 0.42 - a.step * 0.5 - s) % 1) + 1) % 1;
            const hot = Math.exp(-run * 7);
            for (const [w, al] of [[R * 0.036, 0.05 + 0.16 * hot], [R * 0.011, 0.34 + 0.6 * hot]] as const) {
              c.strokeStyle = `rgb(${hot > 0.5 ? "225 250 255" : acc} / ${(al * vis).toFixed(3)})`;
              c.lineWidth = w;
              c.beginPath();
              c.moveTo(prev[0], prev[1]);
              c.lineTo(p[0], p[1]);
              c.stroke();
            }
          }
          prev = p;
        }
      }
      // The chosen mission's Field, sector by sector, risen a little off the ground.
      const chosen = world.sites.find((s) => s.id === v.focus);
      if (chosen) {
        const tiles = fields.get(chosen.id)!;
        tiles.forEach((f, i) => {
          const age = since - 0.45 - i * 0.03;
          const m = at(f.mid);
          if (age <= 0 || m[2][2] <= 0.05) return;
          const inn = Math.min(1, age / 0.28);
          const ink = f.omega ? GOLD : acc;
          const wave = 0.5 + 0.5 * Math.sin(time * 1.6 - (m[0] + m[1]) * 0.05);
          const pts = f.corners.map((p) => at(p)).map(([x, y]) => [m[0] + (x - m[0]) * inn, m[1] + (y - m[1]) * inn] as const);
          c.beginPath();
          pts.forEach(([x, y], n) => (n ? c.lineTo(x, y) : c.moveTo(x, y)));
          c.closePath();
          const flash = Math.max(0, 1 - age / 0.5);
          const fill = c.createRadialGradient(m[0], m[1], 0, m[0], m[1], R * 0.11);
          fill.addColorStop(0, `rgb(${ink} / ${((f.omega ? 0.5 : 0.1) + 0.5 * flash).toFixed(3)})`);
          fill.addColorStop(1, `rgb(${ink} / ${(0.24 + 0.14 * wave + 0.4 * flash).toFixed(3)})`);
          c.fillStyle = fill;
          c.fill();
          c.lineWidth = R * 0.022;
          c.strokeStyle = `rgb(${ink} / 0.16)`;
          c.stroke();
          c.lineWidth = Math.max(0.8, R * 0.007);
          c.strokeStyle = `rgb(${f.omega ? "255 240 205" : "214 247 255"} / ${(0.6 + 0.3 * wave).toFixed(3)})`;
          c.stroke();
        });
      }
      // The beacons: a pool of light, a column rising off the ground, a white-hot core.
      v.spots = [];
      for (const s of world.sites) {
        const up = Math.min(1, Math.max(0, show * (world.sites.length + 2) - s.step * 1.1));
        const p = at(s.at);
        const vis = p[2][2] > 0 ? Math.min(1, p[2][2] * 3) * up : 0;
        if (vis <= 0) continue;
        v.spots.push({ id: s.id, x: p[0] / size, y: p[1] / size });
        if (s.id === v.focus) continue; // its Field stands there
        const final = s.step === world.sites[world.sites.length - 1]!.step;
        const ink = final ? GOLD : acc;
        const beat = 0.75 + 0.25 * Math.sin(time * 2 + s.step * 1.3);
        const dim = (chosen ? 0.55 : 1) * vis;
        const tip = at([s.at[0] * 1.17, s.at[1] * 1.17, s.at[2] * 1.17]);
        const col = c.createLinearGradient(p[0], p[1], tip[0], tip[1]);
        col.addColorStop(0, `rgb(${ink} / ${(0.75 * dim).toFixed(3)})`);
        col.addColorStop(1, `rgb(${ink} / 0)`);
        c.strokeStyle = col;
        for (const w of [R * 0.045, R * 0.016]) {
          c.lineWidth = w;
          c.globalAlpha = w > R * 0.02 ? 0.35 : 1;
          c.beginPath();
          c.moveTo(p[0], p[1]);
          c.lineTo(tip[0], tip[1]);
          c.stroke();
        }
        c.globalAlpha = 1;
        const r = R * 0.12 * beat;
        const pool = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], r);
        pool.addColorStop(0, `rgb(255 255 255 / ${dim.toFixed(3)})`);
        pool.addColorStop(0.16, `rgb(${ink} / ${(0.85 * dim).toFixed(3)})`);
        pool.addColorStop(0.45, `rgb(${ink} / ${(0.2 * dim).toFixed(3)})`);
        pool.addColorStop(1, `rgb(${ink} / 0)`);
        c.fillStyle = pool;
        c.fillRect(p[0] - r, p[1] - r, r * 2, r * 2);
      }
      c.restore();
    }

    const wakeUp = (): void => {
      clearTimeout(slow);
      if (raf) return;
      last = performance.now() - 31;
      raf = requestAnimationFrame(frame);
    };
    v.wake = wakeUp;
    const eye = new IntersectionObserver((list) => {
      inView = list.some((x) => x.isIntersecting);
      if (inView) wakeUp();
    });
    eye.observe(el);
    const back = onUncovered(wakeUp);
    wakeUp();
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(slow);
      eye.disconnect();
      back();
      v.wake = () => {};
      planet?.dispose();
      delete el.dataset.globe;
    };
  }, [campaign, world]);

  const down = (e: PointerEvent<HTMLDivElement>): void => {
    live.current.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
    live.current.vy = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const v = live.current;
    if (!v.drag || v.drag.id !== e.pointerId) return;
    const k = 2 / Math.max(80, e.currentTarget.getBoundingClientRect().width);
    const [dx, dy] = [e.clientX - v.drag.x, e.clientY - v.drag.y];
    v.yaw += dx * k;
    v.pitch = Math.min(0.9, Math.max(-0.9, v.pitch + dy * k));
    v.vy = v.vy * 0.6 + dx * k * 60 * 0.4;
    v.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: v.drag.far + Math.abs(dx) + Math.abs(dy) };
    v.touched = performance.now();
    v.wake();
  };
  const up = (e: PointerEvent<HTMLDivElement>): void => {
    const v = live.current;
    const d = v.drag;
    if (!d || d.id !== e.pointerId) return;
    v.drag = undefined;
    if (e.type === "pointercancel" || d.far > 8) return;
    // A tap: the nearest beacon.
    const r = canvas.current!.getBoundingClientRect();
    const near = v.spots.map((s) => ({ id: s.id, d: Math.hypot(r.left + s.x * r.width - e.clientX, r.top + s.y * r.height - e.clientY) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < 26) {
      const s = v.spots.find((z) => z.id === near.id)!;
      beaconHit(r.left + s.x * r.width, r.top + s.y * r.height);
      onPick(near.id);
    }
  };

  return (
    <div ref={box} className="cg" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} title="Drag to turn the planet, tap a beacon to open its mission" aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}

/** Without the graphics card: a dark ball with a lit edge. */
function plainPlanet(g: CanvasRenderingContext2D, size: number, acc: string): void {
  const [c, R] = [size / 2, size / 2 / EXT];
  const air = g.createRadialGradient(c, c, R * 0.94, c, c, R * 1.25);
  air.addColorStop(0, `rgb(${acc} / 0.5)`);
  air.addColorStop(1, `rgb(${acc} / 0)`);
  g.fillStyle = air;
  g.fillRect(0, 0, size, size);
  const body = g.createRadialGradient(c + R * 0.55, c - R * 0.5, 0, c, c, R * 1.25);
  body.addColorStop(0, "#9fb9c8");
  body.addColorStop(0.3, "#5d5a5c");
  body.addColorStop(0.65, "#1d2430");
  body.addColorStop(1, "#070c16");
  g.fillStyle = body;
  g.beginPath();
  g.arc(c, c, R, 0, Math.PI * 2);
  g.fill();
}
