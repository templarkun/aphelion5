/**
 * Where the missions of a Campaign stand on the planet of the Campaign screen (designer 2027-01-02). The places are
 * a picture, not a rule: a winding road over the side of the planet that faces the player, the two missions of an
 * alternative route one above the other. Looks only.
 */

import type { MissionDef } from "../../../data/campaign.js";

export type V3 = readonly [number, number, number];
export interface Site {
  id: string;
  /** Index of its number in the road (alternative routes share one). */
  step: number;
  lon: number;
  lat: number;
  /** Its point on the planet (radius 1, before the planet is turned). */
  at: V3;
  label: string;
}

const RAD = Math.PI / 180;
const SPAN = 128;

export function place(lon: number, lat: number): V3 {
  return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
}

export function missionSites(groups: readonly (readonly MissionDef[])[]): Site[] {
  const n = groups.length;
  return groups.flatMap((g, i) => {
    const lon = (n > 1 ? -SPAN / 2 + (SPAN * i) / (n - 1) : 0) * RAD;
    const mid = 17 * Math.sin(i * 1.9 + 0.6);
    return g.map((m, k) => {
      const lat = (mid + (g.length > 1 ? 15 - (30 * k) / (g.length - 1) : 0)) * RAD;
      return { id: m.id, step: i, lon, lat, at: place(lon, lat), label: `${String(m.number).padStart(2, "0")}${m.route === "single" ? "" : m.route.split(" ")[0]!.toUpperCase()}` };
    });
  });
}

/** The roads: from every mission of a step to every mission of the next. */
export function roads(sites: readonly Site[]): [Site, Site][] {
  return sites.flatMap((a) => sites.filter((b) => b.step === a.step + 1).map((b): [Site, Site] => [a, b]));
}

/** The planet turned by yaw (about its axis), then tipped by pitch: a point as the player sees it (x right, y up, z towards). */
export function turned([x, y, z]: V3, yaw: number, pitch: number): V3 {
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const X = x * cy + z * sy;
  const Z = -x * sy + z * cy;
  return [X, y * cp - Z * sp, y * sp + Z * cp];
}

/** The turn that brings a site to the middle. */
export const facing = (s: Site): { yaw: number; pitch: number } => ({ yaw: -s.lon, pitch: s.lat });

/** A point of the road between two sites, risen over the ground. */
export function onRoad(a: V3, b: V3, t: number): V3 {
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const w = Math.acos(dot);
  const s = Math.sin(w) || 1;
  const [ka, kb] = w < 1e-4 ? [1 - t, t] : [Math.sin((1 - t) * w) / s, Math.sin(t * w) / s];
  const up = 1 + 0.16 * w * Math.sin(Math.PI * t);
  return [(a[0] * ka + b[0] * kb) * up, (a[1] * ka + b[1] * kb) * up, (a[2] * ka + b[2] * kb) * up];
}

/** Seen: in front of the planet, or beside it (a road that rises past the edge). */
export const seen = (p: V3): number => (p[2] > 0 ? Math.min(1, 0.25 + p[2] * 1.6) : Math.hypot(p[0], p[1]) > 1 ? 0.25 : 0);

/** A mission's Field laid on the ground round its site: each sector's corners, in the same measure as `at`. */
export function fieldOn(s: Site, m: MissionDef): { omega: boolean; mid: V3; corners: V3[] }[] {
  const S3 = Math.sqrt(3);
  const pts = m.map.map((p) => ({ x: S3 * (p.r + p.q / 2), y: 1.5 * p.q, omega: m.omegaSectors.some((o) => o.q === p.q && o.r === p.r) }));
  if (!pts.length) return [];
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const size = Math.min(0.1, 0.78 / (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 2));
  const east: V3 = [Math.cos(s.lon), 0, -Math.sin(s.lon)];
  const north: V3 = [-Math.sin(s.lat) * Math.sin(s.lon), Math.cos(s.lat), -Math.sin(s.lat) * Math.cos(s.lon)];
  const on = (x: number, y: number): V3 => {
    const v = [0, 1, 2].map((i) => s.at[i]! + (east[i]! * x + north[i]! * y) * size);
    const l = Math.hypot(v[0]!, v[1]!, v[2]!) / 1.012;
    return [v[0]! / l, v[1]! / l, v[2]! / l];
  };
  return pts.map((p) => ({
    omega: p.omega,
    mid: on(p.x - cx, p.y - cy),
    corners: [0, 1, 2, 3, 4, 5].map((i) => on(p.x - cx + Math.sin((i * Math.PI) / 3) * 0.9, p.y - cy + Math.cos((i * Math.PI) / 3) * 0.9)),
  }));
}
