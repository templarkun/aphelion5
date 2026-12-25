import { afterEach, describe, expect, it } from "vitest";
import { holdFlat, isFlat, place, seenPart, setBoard, setTilt, stepTilt, tiltAngle, toBoard, toScreen } from "../../src/web/tilt.js";

const lay = (w: number, h: number, bw: number, bh: number) =>
  setBoard({ w, h, x: w / 2, y: h / 2, bw, bh, size: 50, sectors: new Map([["far", [w / 2, h / 2 - bh / 3]], ["mid", [w / 2, h / 2]], ["near", [w / 2, h / 2 + bh / 3]]]) });
const lean = (deg: number) => {
  setTilt((deg * Math.PI) / 180);
  stepTilt(Infinity);
};
afterEach(() => lean(0));

describe("the tilted board", () => {
  it("is exactly the flat board at 0 degrees", () => {
    lay(700, 600, 690, 500);
    lean(0);
    expect(toScreen(123, 456)).toMatchObject({ x: 123, y: 456, k: 1, f: 1 });
    expect(place("near")).toEqual({ x: 350, y: 300 + 500 / 3, s: 50, f: 1 });
  });
  it("finds the board place under any tap, at every angle", () => {
    for (const [w, h, bw, bh] of [[700, 600, 690, 500], [360, 290, 300, 284], [700, 300, 300, 294]] as const)
      for (const deg of [10, 18, 27]) {
        lay(w, h, bw, bh);
        lean(deg);
        for (const x of [0, w / 3, w])
          for (const y of [0, h / 2, h]) {
            const b = toBoard(x, y);
            const s = toScreen(b.x, b.y);
            expect(s.x).toBeCloseTo(x, 6);
            expect(s.y).toBeCloseTo(y, 6);
          }
      }
  });
  it("keeps the whole board inside the Field, its picture covering all of it", () => {
    for (const [w, h, bw, bh] of [[700, 600, 686, 500], [360, 290, 300, 284]] as const)
      for (const deg of [10, 18, 27]) {
        lay(w, h, bw, bh);
        lean(deg);
        for (const sx of [-1, 1])
          for (const sy of [-1, 1]) {
            const p = toScreen(w / 2 + (sx * bw) / 2, h / 2 + (sy * bh) / 2);
            expect(p.x).toBeGreaterThanOrEqual(0);
            expect(p.x).toBeLessThanOrEqual(w);
            expect(p.y).toBeGreaterThanOrEqual(0);
            expect(p.y).toBeLessThanOrEqual(h);
          }
        const r = seenPart();
        for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]] as const) {
          const b = toBoard(x, y);
          expect(b.x).toBeGreaterThanOrEqual(r.x);
          expect(b.x).toBeLessThanOrEqual(r.x + r.w);
          expect(b.y).toBeGreaterThanOrEqual(r.y);
          expect(b.y).toBeLessThanOrEqual(r.y + r.h);
        }
      }
  });
  it("shows nearer rows bigger", () => {
    lay(700, 600, 690, 500);
    lean(18);
    expect(place("near")!.s).toBeGreaterThan(place("mid")!.s);
    expect(place("mid")!.s).toBeGreaterThan(place("far")!.s);
  });
  it("lies flat while a celebration needs it, then leans back", () => {
    lay(700, 600, 690, 500);
    lean(18);
    const a = holdFlat();
    const b = holdFlat();
    stepTilt(100);
    expect(isFlat()).toBe(false);
    stepTilt(400);
    expect(isFlat()).toBe(true);
    a();
    a();
    expect(stepTilt(400)).toBe(false);
    b();
    stepTilt(400);
    expect(tiltAngle()).toBeCloseTo((18 * Math.PI) / 180);
  });
});
