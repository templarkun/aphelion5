// Music (designer 2026-12-19, src/web/music.ts): the files reach the game and the shuffle never repeats.
import { describe, expect, it } from "vitest";
import { AMBIENT, LOOPS, OVERLOADS, STINGS, THEME, TIMING, WAVES, pick, trackName } from "../../src/web/music.js";
import { SOUNDS } from "../../src/web/sound.js";

describe("music", () => {
  it("has the theme, the waves, the Overload pool, the sting and the ambient bed", () => {
    expect(SOUNDS[THEME]).toBeDefined();
    expect(STINGS()).toEqual(["music-sting-omega", "music-sting-omega-choir", "music-sting-omega-fanfare", "music-sting-omega-impact", "music-sting-omega-taiko"]);
    expect(SOUNDS[AMBIENT]).toBeDefined();
    expect(WAVES()).toEqual(["music-wave-bastion", "music-wave-cartographer", "music-wave-drift", "music-wave-horizon", "music-wave-lattice", "music-wave-orbit", "music-wave-signal", "music-wave-tidewater", "music-wave-vigil"]);
    expect(OVERLOADS()).toEqual(["music-overload-a", "music-overload-a3", "music-overload-a3-soft", "music-overload-c"]);
  });
  it("names every piece for the Menu", () => {
    expect([THEME, ...WAVES(), ...OVERLOADS()].map(trackName)).toEqual(["Main theme", "Bastion", "Cartographer", "Drift", "Horizon", "Lattice", "Orbit", "Signal", "Tidewater", "Vigil", "Overload A", "Overload A3", "Overload A3 soft", "Overload C"]);
  });
  it("names every Omega sting", () => {
    expect(STINGS().map(trackName).every((n) => n.startsWith("Omega down"))).toBe(true);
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
  it("continuous loops a piece once or twice; waves one to three times, then a quiet phase, not silence", () => {
    expect(LOOPS.continuous).toEqual([1, 2]);
    expect(LOOPS.waves).toEqual([1, 3]);
    expect(TIMING.quietLevel).toBeGreaterThan(0);
    expect(TIMING.quietLevel).toBeLessThan(0.2);
    expect(TIMING.outOfOverload).toBeGreaterThan(TIMING.intoOverload);
    // after an Omega sting the next piece starts at once, under it (designer: no gap)
    expect(TIMING.stingSwitchAt).toBeLessThan(1);
  });
});
