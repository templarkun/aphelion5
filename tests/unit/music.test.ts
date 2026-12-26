// Music (designer 2026-12-19, src/web/music.ts): the files reach the game and the shuffle never repeats.
import { describe, expect, it } from "vitest";
import { AMBIENT, BEDS, LIFTS, ONESHOTS, OVERLOAD_ONESHOTS, LOOPS, OVERLOADS, STINGS, THEME, TIMING, WAVES, pick, revealTrigger, trackName } from "../../src/web/music.js";
import { SOUNDS } from "../../src/web/sound.js";
import { gameData } from "../../src/web/data.js";

describe("music", () => {
  it("has the theme, the waves, the Overload pool, the sting and the ambient bed", () => {
    expect(SOUNDS[THEME]).toBeDefined();
    expect(STINGS()).toEqual(["music-sting-omega", "music-sting-omega-echo", "music-sting-omega-pulse"]);
    expect(LIFTS()).toEqual(["music-lift-momentum"]);
    expect(SOUNDS[AMBIENT]).toBeDefined();
    expect(WAVES()).toEqual(["music-wave-drift", "music-wave-halo", "music-wave-meridian", "music-wave-orbit", "music-wave-vigil", "music-wave-waypoint"]);
    expect(OVERLOADS()).toEqual(["music-overload-a3", "music-overload-a3-soft", "music-overload-c"]);
  });
  it("names every piece for the Menu", () => {
    expect([THEME, ...WAVES(), ...OVERLOADS()].map(trackName)).toEqual(["Main theme", "Drift", "Halo", "Meridian", "Orbit", "Vigil", "Waypoint", "Overload A3", "Overload A3 soft", "Overload C"]);
  });
  it("names every Omega sting", () => {
    expect(STINGS().map(trackName).every((n) => n.startsWith("Omega down"))).toBe(true);
    expect(LIFTS().map(trackName)).toEqual(["Momentum"]);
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
  it("pieces loop once or twice; Waves is quiet by default (not silence), lifted by triggers and once after a long quiet", () => {
    expect(LOOPS.continuous).toEqual([1, 2]);
    expect(LOOPS.waves).toEqual([1, 2]);
    expect(TIMING.liftHold).toBeGreaterThan(30);
    expect(TIMING.longQuietMin).toBeGreaterThanOrEqual(180);
    expect(TIMING.longQuietMax).toBeGreaterThan(TIMING.longQuietMin);
    expect(TIMING.quietLevel).toBeGreaterThan(0);
    expect(TIMING.quietLevel).toBeLessThan(0.2);
    expect(TIMING.outOfOverload).toBeLessThanOrEqual(3); // designer 2026-12-19: fast back to command music
    // a short sting plays together with the piece (a light dip); a lift crossfades in quickly
    expect(TIMING.stingDip).toBeGreaterThan(0.4);
    expect(TIMING.liftFade).toBeLessThanOrEqual(3);
  });
  it("has three ambient beds and the ship sounds; the Overload ones are among them", () => {
    expect(BEDS()).toEqual(["ambient-bridge", "ambient-field", "ambient-hull"]);
    expect(ONESHOTS()).toEqual(["ambient-oneshot-airlock-cycle", "ambient-oneshot-comms", "ambient-oneshot-coolant-vent", "ambient-oneshot-hull-settle", "ambient-oneshot-power-shift", "ambient-oneshot-reactor-swell", "ambient-oneshot-sensor-ping"]);
    for (const f of OVERLOAD_ONESHOTS.filter((x) => ONESHOTS().includes(x))) expect(ONESHOTS()).toContain(f);
    expect(TIMING.shotQuiet[0]).toBeLessThan(TIMING.shotFull[0]);
  });
  it("an Alpha revealed leaves the music as it is; a Beta, a Gamma and a Sentinel do not (designer 2026-12-26)", () => {
    const role = (id: string) => gameData().units.byId.get(id)?.role;
    expect(["O_01", "O_02", "O_03"].map((id) => revealTrigger("Omega", role(id)))).toEqual([undefined, "omega-reveal", "omega-reveal"]);
    expect(revealTrigger("Sentinel", undefined)).toBe("sentinel-reveal");
    expect(revealTrigger("Bot", undefined)).toBeUndefined();
  });
});
