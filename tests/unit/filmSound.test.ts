// The sound of the films (designer 2026-12-24, src/web/filmSound.ts).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FILM_SOUND, LEVELS, scoreAt } from "../../src/web/filmSound.js";
import { BEDS } from "../../src/web/music.js";
import { SOUNDS } from "../../src/web/sound.js";
import { WITHDRAW } from "../../src/web/outro/loss/timeline.js";
import { VOID } from "../../src/web/outro/victory/timeline.js";
import { intro2 } from "../../src/web/briefing/styles/intro2/index.js";

describe("film sound", () => {
  it("every score, background and effect of the scored films has its file", () => {
    for (const f of Object.values(FILM_SOUND)) {
      expect(SOUNDS[f.score], f.score).toBeDefined();
      for (const b of f.beds) expect(SOUNDS[b.file], b.file).toBeDefined();
    }
    for (const n of Object.keys(LEVELS)) expect(SOUNDS[`sfx-${n}`], n).toBeDefined();
    const hooks = readFileSync("src/web/briefing/soundHooks.ts", "utf8");
    for (const m of hooks.matchAll(/ fx\("([a-z-]+)"\)/g)) expect(SOUNDS[`sfx-${m[1]}`], m[1]).toBeDefined();
  });
  it("the score's big moment falls on the film's, at every speed", () => {
    expect(FILM_SOUND.voidseal.hit).toBe(VOID.RELEASE_AT);
    expect(FILM_SOUND.withdrawal.hit).toBe(WITHDRAW.JUMP_AT);
    for (const speed of [0.6, 1, 1.6]) {
      expect(scoreAt(16.3, 16.3, speed)).toBeCloseTo(16.3);
      // one second of the page's clock is one second of music
      expect(scoreAt(16.3, 10 + speed, speed) - scoreAt(16.3, 10, speed)).toBeCloseTo(1);
    }
  });
  it("the void's background stops for the held breath before the release", () => {
    const [dark, light] = FILM_SOUND.voidseal.beds;
    expect(dark!.to).toBeLessThan(VOID.RELEASE_AT - 0.2);
    expect(light!.from).toBeGreaterThan(VOID.RELEASE_AT);
  });
  it("both capital ship films have the score and light their drives and burn away with a sound", () => {
    for (const film of [intro2.intro, intro2.firstIntro!]) {
      expect(film.sound).toBe("intro");
      expect(film.cues?.map((c) => c.at)).toEqual([1.25, 9.3]);
    }
  });
  it("the films' backgrounds are never picked as the ship's ambience in play", () => {
    expect(BEDS().some((f) => f.includes("film"))).toBe(false);
  });
});
