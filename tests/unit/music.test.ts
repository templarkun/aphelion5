// Music (designer 2026-12-19, src/web/music.ts): the files reach the game and the shuffle never repeats.
import { describe, expect, it } from "vitest";
import { AMBIENT, OVERLOADS, STING, THEME, WAVES, pick, trackName } from "../../src/web/music.js";
import { SOUNDS } from "../../src/web/sound.js";

describe("music", () => {
  it("has the theme, the waves, the Overload pool, the sting and the ambient bed", () => {
    expect(SOUNDS[THEME]).toBeDefined();
    expect(SOUNDS[STING]).toBeDefined();
    expect(SOUNDS[AMBIENT]).toBeDefined();
    expect(WAVES()).toEqual(["music-wave-drift", "music-wave-vigil"]);
    expect(OVERLOADS()).toEqual(["music-overload-a", "music-overload-a3", "music-overload-a3-soft", "music-overload-c", "music-overload-c3", "music-overload-c3-soft"]);
  });
  it("names every piece for the Menu", () => {
    expect([THEME, ...WAVES(), ...OVERLOADS()].map(trackName)).toEqual(["Main theme", "Drift", "Vigil", "Overload A", "Overload A3", "Overload A3 soft", "Overload C", "Overload C3", "Overload C3 soft"]);
  });
  it("never picks the same piece twice in a row when there is another", () => {
    let last = "";
    let r = 0;
    for (let i = 0; i < 200; i++) {
      const f = pick(OVERLOADS(), last, () => (r = (r * 9301 + 49297) % 233280) / 233280)!;
      expect(f).not.toBe(last);
      last = f;
    }
    expect(pick(["only"], "only")).toBe("only");
    expect(pick([], "x")).toBeUndefined();
  });
});
