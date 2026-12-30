// Keeping the high-detail films smooth and sharp (designer 2026-12-24: the capital ship intro had "a
// compressed look" on an iPad): when a film goes down a level, when it goes back, when it gives up.
import { afterEach, describe, expect, it, vi } from "vitest";
import { filmRan, setFilmChoice, wantsHighDetail } from "../../src/web/film/films.js";
import { createPace, WINDOW } from "../../src/web/film/pace.js";
import { createPatience, PATIENCE } from "../../src/web/film/patience.js";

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
  it("keeps a film that is slow but watchable: 15 pictures a second, all through", () => {
    const p = play(createPace(4), () => 66.7);
    expect([p.level, p.slow, p.fine]).toEqual([3, "", true]);
  });
  it("forgives a slow start and a busy moment", () => {
    expect(play(createPace(4), (_, i) => (i < 40 ? 180 : 30)).slow).toBe("");
    expect(play(createPace(4), (_, i) => (i > 100 && i < 130 ? 140 : 40)).slow).toBe("");
    expect(play(createPace(4), (_, i) => (i < 5 ? 1500 : 30)).slow).toBe("");
  });
  it("says when even the lowest level is far too slow, for seconds on end, within the length of the intro", () => {
    const after = (ms: number, s: number) => play(createPace(4), () => ms, Math.round((s * 1000) / ms)).slow;
    expect([after(125, 4), after(125, 9)]).toEqual(["", "next"]);
    expect([after(400, 4), after(400, 10)]).toEqual(["", "now"]);
    expect(after(1400, 10)).toBe("now");
  });
  it("starts where the device was right last time, and counts nothing at first or after a gap", () => {
    const p = createPace(4, 2);
    expect(p.level).toBe(2);
    p.note(5000);
    play(p, () => 60, 6 + WINDOW - 1);
    expect(p.level).toBe(2);
    p.note(60);
    expect(p.level).toBe(3);
  });
});

describe("Automatic: which films this device plays", () => {
  const kept = new Map<string, string>();
  const slow = { slow: "next", fine: false, level: 3 };
  const well = { slow: "", fine: true, level: 0 };
  const store = () =>
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  afterEach(() => {
    kept.clear();
    vi.unstubAllGlobals();
  });
  it("one bad film is not enough, two in a row are; a good one in between clears it", () => {
    store();
    filmRan(slow);
    expect(wantsHighDetail()).toBe(true);
    filmRan(well);
    filmRan(slow);
    expect(wantsHighDetail()).toBe(true);
    filmRan(slow);
    expect(wantsHighDetail()).toBe(false);
    setFilmChoice("auto");
    expect(wantsHighDetail()).toBe(true);
  });
  it("forgets what the stricter rule before it had found", () => {
    store();
    kept.set("aphelion5.films.slow", "1");
    expect(wantsHighDetail()).toBe(true);
  });
  it("remembers one step less detail at most from one film", () => {
    store();
    filmRan(slow);
    expect(kept.get("aphelion5.films.level")).toBe("1");
  });
});

describe("waiting for a film to get ready", () => {
  it("counts only the time the player waits: not at Tap to begin, not a page that stands still", () => {
    const p = createPatience();
    let now = 1;
    for (let i = 0; i < 4000; i++) expect(p.over(true, (now += 16))).toBe(false);
    expect(p.over(false, (now += 9000))).toBe(false);
    let waited = 0;
    while (!p.over(false, (now += 16))) waited += 16;
    expect(waited).toBeGreaterThan(PATIENCE - 400);
    expect(waited).toBeLessThan(PATIENCE + 100);
  });
});
