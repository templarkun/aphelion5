// Keeping the high-detail films smooth and sharp (designer 2026-12-24: the capital ship intro had "a
// compressed look" on an iPad): when a film goes down a level, when it goes back, when it gives up.
import { describe, expect, it } from "vitest";
import { createPace, WINDOW } from "../../src/web/film/pace.js";

const play = (p: ReturnType<typeof createPace>, ms: (level: number, i: number) => number, frames = 400) => {
  for (let i = 0; i < frames; i++) p.note(ms(p.level, i));
  return p;
};

describe("the pace of a high-detail film", () => {
  it("stays at full detail on a fast device, a hiccup now and then does not matter", () => {
    expect(play(createPace(4), (_, i) => (i % 9 === 0 ? 90 : 16.7)).level).toBe(0);
  });
  it("goes down only as far as it needs to", () => {
    const p = play(createPace(4), (level) => [48, 40, 20, 16.7][level]!);
    expect([p.level, p.slow]).toEqual([2, ""]);
  });
  it("goes back to full detail when the display itself shows 30 pictures a second", () => {
    const p = play(createPace(4), () => 33.3);
    expect([p.level, p.slow]).toEqual([0, ""]);
  });
  it("says when even the lowest level is not smooth", () => {
    expect(play(createPace(4), (level) => 90 - level * 5).slow).toBe("next");
    expect(play(createPace(4), () => 300).slow).toBe("now");
  });
  it("starts where the device was right last time, and counts nothing at first or after a gap", () => {
    const p = createPace(4, 2);
    expect(p.level).toBe(2);
    play(p, () => 5000, 200);
    play(p, () => 60, 6 + WINDOW - 1);
    expect(p.level).toBe(2);
    p.note(60);
    expect(p.level).toBe(3);
  });
});
