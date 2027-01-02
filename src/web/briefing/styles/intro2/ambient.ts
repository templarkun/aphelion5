/**
 * Style "intro2": the background of the menu screens, after the intro's picture. Deep space;
 * along the foot of the screen the planet's dark curve with its lit edge, the sunrise to the
 * right; soft blue-white exhaust dust drifting back (right to left) across the screen, and now
 * and then a thin ion trail. All of it leans a little with the pointer and rushes for a moment
 * when the step changes. The dust takes the accent colour (so it reddens with the Threat).
 * Looks only.
 */

import type { AmbientPainter } from "../types.js";

interface Star {
  x: number;
  y: number;
  z: number;
  r: number;
  tw: number;
  hue: string;
}
interface Puff {
  x: number;
  y: number;
  v: number;
  r: number;
  ph: number;
  near: number;
}
/** Clouds of thin gas, painted once, small, and drawn large: blue above, violet to the left, warm by the sunrise. */
function nebula(): HTMLCanvasElement {
  const [W, H] = [240, 150];
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  if (!g) return cv;
  const img = g.createImageData(W, H);
  const hash = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const noise = (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - i, y - j].map((f) => f * f * (3 - 2 * f)) as [number, number];
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
  };
  const fbm = (x: number, y: number) => noise(x, y) * 0.5 + noise(x * 2.1 + 7, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3 + 3) * 0.15 + noise(x * 8.7, y * 8.7) * 0.08;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [u, v] = [x / W, y / H];
      const wx = fbm(u * 3.4 + 5, v * 3.4) * 1.7;
      const wy = fbm(u * 3.4, v * 3.4 + 9) * 1.7;
      const body = Math.max(0, fbm(u * 3.2 + wx, v * 2.6 + wy) - 0.43) * 3.1;
      const vein = Math.pow(1 - Math.abs(fbm(u * 5 + wy, v * 4 + wx) * 2 - 1), 7) * 0.7;
      const d = Math.min(1, body * (0.55 + vein));
      const warm = Math.max(0, 1 - Math.hypot(u - 0.92, (v - 0.9) * 0.9) * 1.7);
      const violet = Math.max(0, 1 - Math.hypot(u - 0.2, v - 0.55) * 1.9);
      const edge = Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 9);
      const n = (y * W + x) * 4;
      img.data[n] = 46 + 100 * violet + 200 * warm;
      img.data[n + 1] = 128 - 46 * violet + 20 * warm;
      img.data[n + 2] = 205 + 30 * violet - 110 * warm;
      img.data[n + 3] = 255 * d * edge * 0.5;
    }
  g.putImageData(img, 0, 0);
  return cv;
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const wrap = (v: number) => ((v % 1) + 1) % 1;

export function createAmbient(): AmbientPainter {
  const hues = ["255 255 255", "196 226 255", "255 232 190", "214 220 255"];
  const stars: Star[] = Array.from({ length: 170 }, () => ({ x: Math.random(), y: Math.random() * 0.9, z: Math.random() < 0.6 ? 0.25 : Math.random() < 0.7 ? 0.55 : 1, r: rnd(0.4, 1.4), tw: rnd(0, 6.28), hue: hues[Math.floor(Math.random() * hues.length)]! }));
  const dust: Puff[] = Array.from({ length: 12 }, () => {
    const near = Math.random();
    return { x: Math.random(), y: Math.random(), v: rnd(0.012, 0.03) * (0.5 + near), r: rnd(40, 130) * (0.5 + near), ph: rnd(0, 6.28), near };
  });
  const trails: Puff[] = Array.from({ length: 3 }, () => ({ x: Math.random(), y: rnd(0.1, 0.8), v: rnd(0.05, 0.09), r: rnd(0.16, 0.3), ph: rnd(0, 6.28), near: 1 }));
  // Motes: fine grains of dust close by, caught in the sunlight.
  const motes: Puff[] = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), v: rnd(0.008, 0.03), r: rnd(0.7, 1.9), ph: rnd(0, 6.28), near: Math.random() }));
  const shafts = Array.from({ length: 7 }, (_, i) => ({ a: Math.PI * (1.03 + i * 0.075) + rnd(-0.05, 0.05), w: rnd(0.018, 0.05), ph: rnd(0, 6.28) }));
  let gas: HTMLCanvasElement | undefined;
  let scroll = 0;

  return (g, w, h, dt, t, env) => {
    const { still, rush, acc } = env;
    scroll += dt * (0.003 + rush * 0.7);
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = "lighter";

    // Thin gas far behind, leaning a little, breathing.
    gas ??= nebula();
    g.globalAlpha = 0.85 + 0.15 * Math.sin(t * 0.23);
    g.imageSmoothingQuality = "high";
    g.drawImage(gas, -w * 0.09 - env.mx * 26 + Math.sin(t * 0.03) * w * 0.03, -h * 0.09 - env.my * 18, w * 1.18, h * 1.12);
    g.globalAlpha = 1;

    // Stars, three depths.
    for (const s of stars) {
      const x = wrap(s.x - scroll * s.z - env.mx * 0.02 * s.z) * w;
      const y = wrap(s.y - env.my * 0.02 * s.z) * h;
      const a = (0.3 + 0.6 * s.z) * (0.65 + 0.35 * Math.sin(t * (0.8 + s.z) + s.tw));
      g.fillStyle = `rgb(${s.hue} / ${a.toFixed(3)})`;
      const r = s.r * (0.6 + s.z * 0.7);
      if (Math.abs(rush) > 0.05) g.fillRect(x, y - r / 2, r + Math.abs(rush) * 70 * s.z, r);
      else g.fillRect(x - r / 2, y - r / 2, r, r);
    }

    // The planet: a great dark curve along the foot of the screen, its edge lit, the sunrise to the right.
    const R = Math.max(w, h) * 2.4;
    const px = w * 0.4 - env.mx * 14;
    const top = h * 0.86 - env.my * 8 + Math.max(0, 700 - h) * 0.04;
    const py = top + R;
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "rgb(2 5 11 / 0.92)";
    g.beginPath();
    g.arc(px, py, R, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = "lighter";
    // The air: a thin bright line at the edge, a soft glow above it, a little light inside.
    const air = g.createRadialGradient(px, py, R - 46, px, py, R + 120);
    air.addColorStop(0, "rgb(40 90 150 / 0)");
    air.addColorStop(0.26, "rgb(70 130 200 / 0.16)");
    air.addColorStop(0.275, "rgb(190 235 255 / 0.5)");
    air.addColorStop(0.3, "rgb(80 150 230 / 0.2)");
    air.addColorStop(0.55, "rgb(40 90 190 / 0.07)");
    air.addColorStop(1, "rgb(30 60 160 / 0)");
    g.fillStyle = air;
    g.fillRect(0, top - 130, w, h - top + 130);
    // The sunrise: where the edge meets the right of the screen.
    const sx = w * 0.9 - env.mx * 14;
    const sy = py - Math.sqrt(Math.max(0, R * R - (sx - px) * (sx - px)));
    const breathe = 1 + 0.04 * Math.sin(t * 0.6);
    const sun = g.createRadialGradient(sx, sy, 0, sx, sy, Math.max(w, h) * 0.5 * breathe);
    sun.addColorStop(0, "rgb(255 244 220 / 0.85)");
    sun.addColorStop(0.035, "rgb(255 200 130 / 0.5)");
    sun.addColorStop(0.16, "rgb(255 150 80 / 0.16)");
    sun.addColorStop(0.5, "rgb(255 130 70 / 0.04)");
    sun.addColorStop(1, "rgb(255 130 70 / 0)");
    g.fillStyle = sun;
    g.fillRect(0, 0, w, h);
    // Shafts of sunlight fanning out through the dust, each brightening and fading by itself.
    const far = Math.max(w, h) * 0.85;
    for (const f of shafts) {
      const al = 0.075 * (0.55 + 0.45 * Math.sin(t * 0.21 + f.ph));
      const ang = f.a + 0.02 * Math.sin(t * 0.09 + f.ph);
      const ray = g.createRadialGradient(sx, sy, 0, sx, sy, far);
      ray.addColorStop(0, `rgb(255 222 176 / ${al.toFixed(3)})`);
      ray.addColorStop(0.45, `rgb(255 190 140 / ${(al * 0.4).toFixed(3)})`);
      ray.addColorStop(1, "rgb(255 180 130 / 0)");
      g.fillStyle = ray;
      // Three widths laid over each other: soft sides.
      for (const k of [1, 0.66, 0.33]) {
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(sx + Math.cos(ang - f.w * k) * far, sy + Math.sin(ang - f.w * k) * far);
        g.lineTo(sx + Math.cos(ang + f.w * k) * far, sy + Math.sin(ang + f.w * k) * far);
        g.fill();
      }
    }
    // A long streak of light through it, as a lens gives.
    const st = g.createLinearGradient(sx - w * 0.6, 0, sx + w * 0.2, 0);
    st.addColorStop(0, "rgb(255 200 140 / 0)");
    st.addColorStop(0.75, "rgb(255 226 190 / 0.35)");
    st.addColorStop(1, "rgb(255 200 140 / 0)");
    g.fillStyle = st;
    g.fillRect(sx - w * 0.6, sy - 1, w * 0.8, 2);

    // Exhaust dust: soft, slow, drifting back across the screen; the near ones bigger and faster.
    for (const d of dust) {
      if (!still) {
        d.x = wrap(d.x - (d.v + rush * 0.55 * (0.4 + d.near)) * dt);
        d.y = wrap(d.y + Math.sin(t * 0.3 + d.ph) * 0.004 * dt);
      }
      const x = wrap(d.x - env.mx * 0.04 * (0.4 + d.near)) * (w + 400) - 200;
      const y = wrap(d.y - env.my * 0.04 * (0.4 + d.near)) * (h + 200) - 100;
      const a = (0.05 + 0.04 * d.near) * (0.7 + 0.3 * Math.sin(t * 0.5 + d.ph));
      const grd = g.createRadialGradient(x, y, 0, x, y, d.r);
      grd.addColorStop(0, `rgb(${d.ph > 2.2 ? acc : "150 190 255"} / ${a.toFixed(3)})`);
      grd.addColorStop(0.5, `rgb(${d.ph > 2.2 ? acc : "120 150 255"} / ${(a * 0.4).toFixed(3)})`);
      grd.addColorStop(1, "rgb(0 0 0 / 0)");
      g.fillStyle = grd;
      g.fillRect(x - d.r, y - d.r, d.r * 2, d.r * 2);
    }
    for (const d of motes) {
      if (!still) {
        d.x = wrap(d.x - (d.v + rush * 0.8 * (0.3 + d.near)) * dt);
        d.y = wrap(d.y + Math.sin(t * 0.4 + d.ph) * 0.006 * dt);
      }
      const x = wrap(d.x - env.mx * 0.05 * d.near) * w;
      const y = wrap(d.y - env.my * 0.05 * d.near) * h;
      const sunny = Math.max(0, 1 - Math.hypot(x - sx, y - sy) / (Math.max(w, h) * 0.75));
      const a = (0.16 + 0.5 * sunny) * (0.5 + 0.5 * Math.sin(t * 0.9 + d.ph));
      const r = d.r * (1 + d.near) * 1.6;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, `rgb(255 246 230 / ${a.toFixed(3)})`);
      grd.addColorStop(0.4, `rgb(${sunny > 0.35 ? "255 196 130" : acc} / ${(a * 0.5).toFixed(3)})`);
      grd.addColorStop(1, "rgb(0 0 0 / 0)");
      g.fillStyle = grd;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Ion trails: a thin bright thread with a hot head, crossing now and then.
    for (const s of trails) {
      if (!still) s.x = wrap(s.x - (s.v + Math.abs(rush) * 0.9) * dt);
      const len = s.r * w;
      const x = s.x * (w + len * 3) - len;
      const y = s.y * h - env.my * 24 + Math.sin(t * 0.2 + s.ph) * 14;
      const grd = g.createLinearGradient(x, y, x + len, y);
      grd.addColorStop(0, `rgb(255 255 255 / 0.5)`);
      grd.addColorStop(0.06, `rgb(${acc} / 0.3)`);
      grd.addColorStop(1, "rgb(0 0 0 / 0)");
      g.strokeStyle = grd;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + len, y + len * 0.03);
      g.stroke();
    }
    g.globalCompositeOperation = "source-over";
  };
}
