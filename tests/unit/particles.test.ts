/**
 * Bug fix 2026-11-22 (round 27, batch 14 T14_R27_01): a frame whose time is a little before the
 * last one (the first frame of the menu's particle loop) made particles' age negative, and a plasma
 * particle (intro2's motes) asked the canvas for a gradient with a negative radius, which throws.
 */
import { expect, test, vi } from "vitest";
import { burst, drawParticles, edgeAt, edgeNear, edgeOf, front, particles, stepParticles } from "../../src/web/briefing/particles.js";

test("particles never draw a negative radius, even after a step back in time", () => {
  particles.length = 0;
  burst(100, 100, { count: 20, shape: "mote", life: 0.6, size: 2.4 });
  burst(100, 100, { count: 20, shape: "gas", life: 0.6, size: 2.4 });
  front(100, 100, "110 231 255", 90);
  const sizes: number[] = [];
  const g = new Proxy(
    {},
    {
      get: (_t, k) => {
        if (k === "createRadialGradient") return () => ({ addColorStop: () => {} });
        if (k === "drawImage") return (_p: unknown, _x: number, _y: number, w: number, h: number) => sizes.push(w, h);
        return () => {};
      },
      set: (_t, k, v) => (k === "globalAlpha" && sizes.push(v as number), true),
    },
  ) as unknown as CanvasRenderingContext2D;
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => g }) });
  for (const dt of [-0.3, 0.31, 0.1, 0.3]) {
    stepParticles(dt);
    drawParticles(g);
  }
  vi.unstubAllGlobals();
  expect(sizes.length).toBeGreaterThan(0);
  expect(sizes.every((v) => v >= 0)).toBe(true);
  particles.length = 0;
});

test("the edge of a plate: cut corners, all the way round, out of the box", () => {
  const e = edgeOf({ left: 10, top: 20, right: 210, bottom: 120 }, 11);
  expect(e.pts).toHaveLength(6);
  const len = e.at[e.at.length - 1]!;
  expect(len).toBeCloseTo(600 - 4 * 11 + 2 * 11 * Math.SQRT2, 5);
  for (const s of [-30, 0, 55, 250, 470, len + 12]) {
    const [x, y, a] = edgeAt(e, s);
    expect(edgeAt(e, s + len)[0]).toBeCloseTo(x, 5);
    // A step outwards leaves the box or its cut corner; a step inwards stays in.
    expect(x - Math.cos(a) * 4).toBeGreaterThan(10);
    expect(x - Math.cos(a) * 4).toBeLessThan(210);
    expect(y - Math.sin(a) * 4).toBeGreaterThan(20);
    expect(y - Math.sin(a) * 4).toBeLessThan(120);
  }
  const [nx, ny] = edgeAt(e, edgeNear(e, 120, 118));
  expect(Math.hypot(nx - 120, ny - 120)).toBeLessThan(5);
});

test("a front runs out to about its reach and everything dies away", () => {
  particles.length = 0;
  front(0, 0, "110 231 255", 200, { life: 0.5 });
  const n = particles.length;
  expect(n).toBeGreaterThan(20);
  const far = [0];
  for (let i = 0; i < 90; i++) {
    stepParticles(1 / 60);
    for (const p of particles) far.push(Math.hypot(p.x, p.y));
  }
  expect(Math.max(...far)).toBeGreaterThan(170);
  expect(Math.max(...far)).toBeLessThan(250);
  expect(particles).toHaveLength(0);
});
