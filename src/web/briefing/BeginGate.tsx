/**
 * "Tap to begin" (designer 2026-12-24: "There is no sound on any device until I tap the screen"). No
 * browser lets a page play sound before the player has touched it, so the game opens on this quiet
 * picture: the planet's edge and the sunrise of the menu, the mark with motes of light running round
 * its orbits. Behind it the film and its sound get ready; at the tap the motes are thrown outwards,
 * the picture goes dark and the intro starts, with sound from its first moment.
 */

import { useEffect, useRef, useState } from "react";
import { Hexagon } from "lucide-react";
import { AmbientLayer } from "./fx.js";
import { Logo } from "./IntroSequence.js";
import { briefStyle } from "./styles/index.js";

const OUT_MS = 520;
const MOTES = 230;

export function BeginGate({ onBegin, onGone }: { onBegin: () => void; onGone: () => void }) {
  const [out, setOut] = useState(false);
  const outAt = useRef(0);
  const cv = useRef<HTMLCanvasElement>(null);
  const acc = briefStyle().acc;

  function begin(): void {
    if (outAt.current) return;
    outAt.current = performance.now();
    setOut(true);
    // The film starts behind the last of the fade.
    setTimeout(onBegin, OUT_MS - 120);
    setTimeout(onGone, OUT_MS);
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      begin();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  // The motes: two streams round the mark's two orbits, a few straying, brighter at the far point.
  useEffect(() => {
    const c = cv.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    const dot = document.createElement("canvas");
    dot.width = dot.height = 32;
    const d = dot.getContext("2d")!;
    const soft = d.createRadialGradient(16, 16, 0, 16, 16, 16);
    soft.addColorStop(0, "rgb(255 255 255 / 1)");
    soft.addColorStop(0.18, `rgb(${acc} / 0.8)`);
    soft.addColorStop(0.5, `rgb(${acc} / 0.16)`);
    soft.addColorStop(1, `rgb(${acc} / 0)`);
    d.fillStyle = soft;
    d.fillRect(0, 0, 32, 32);
    const motes = Array.from({ length: MOTES }, (_, i) => {
      const stray = (Math.random() + Math.random() - 1) * 0.16;
      return { ring: i % 3 === 0 ? 1 : 0, a: Math.random() * 6.283, v: 0.35 + Math.random() * 0.4, k: 1 + stray, size: 1.2 + Math.random() ** 3 * 4, ph: Math.random() * 6.283, fly: 0.6 + Math.random() * 1.6 };
    });
    let raf = 0;
    const from = performance.now();
    const frame = () => {
      const now = performance.now();
      const t = (now - from) / 1000;
      const box = c.clientWidth;
      const k = Math.min(2, devicePixelRatio || 1);
      if (c.width !== Math.round(box * k)) c.width = c.height = Math.round(box * k);
      g.setTransform(k, 0, 0, k, (box * k) / 2, (box * k) / 2);
      g.clearRect(-box, -box, box * 2, box * 2);
      g.globalCompositeOperation = "lighter";
      const o = outAt.current ? Math.min(1, (now - outAt.current) / OUT_MS) : 0;
      const u = box / 360; // the mark is drawn 120 units wide, 150 px on a 360 px canvas
      const come = Math.min(1, t / 1.2);
      for (const m of motes) {
        const a = m.a + t * m.v * (m.ring ? -1 : 1);
        const tilt = ((m.ring ? 24 : -24) * Math.PI) / 180;
        const grow = m.k * (1 + (1 - come) ** 3 * 0.8) * (1 + o * o * 3 * m.fly);
        const ex = Math.cos(a) * 67.5 * grow;
        const ey = Math.sin(a) * 27.5 * grow;
        const x = (ex * Math.cos(tilt) - ey * Math.sin(tilt)) * u;
        const y = (ex * Math.sin(tilt) + ey * Math.cos(tilt)) * u;
        const near = 0.55 + 0.45 * Math.sin(a); // the near side of the orbit is brighter and bigger
        const s = m.size * (0.7 + near * 0.8) * u * 2.4;
        g.globalAlpha = come * (1 - o * o) * (0.18 + 0.7 * near) * (0.7 + 0.3 * Math.sin(t * 3 + m.ph));
        g.drawImage(dot, x - s, y - s, s * 2, s * 2);
      }
      g.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [acc]);

  return (
    <button type="button" className={`bf-begin ${out ? "out" : ""}`} data-action="begin" onClick={begin} aria-label="Aphelion 5. Tap to begin.">
      <AmbientLayer rgb={acc} inFilm />
      <span className="bf-begin-mark">
        <canvas ref={cv} aria-hidden="true" />
        <Logo size={150} draw />
      </span>
      <span className="bf-begin-name bf-glow">APHELION 5</span>
      <span className="bf-begin-ask">
        <Hexagon size={13} aria-hidden="true" /> TAP TO BEGIN <Hexagon size={13} aria-hidden="true" />
      </span>
    </button>
  );
}
