// The sound of the films (designer 2026-12-24, src/web/filmSound.ts).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FILM_SOUND, LEVELS, scoreAt } from "../../src/web/filmSound.js";
import { BEDS } from "../../src/web/music.js";
import { SOUNDS } from "../../src/web/sound.js";
import { CLAIM } from "../../src/web/outro/orbital/claim.js";
import { DAWN } from "../../src/web/outro/terraformer2/dawn.js";
import { HOMEWARD } from "../../src/web/outro/victory/homecoming/times.js";
import { RIVER } from "../../src/web/outro/surface/river.js";
import { RAIN } from "../../src/web/outro/surface/timeline.js";
import { LEAD, LEAP } from "../../src/web/outro/victory/starchart/leap.js";
import { SIGNAL, WITHDRAW } from "../../src/web/outro/loss/timeline.js";
import { CHART, FORGE, VOID } from "../../src/web/outro/victory/timeline.js";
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
    expect(FILM_SOUND.homecoming.hit).toBe(HOMEWARD.WAVE_AT);
    expect(FILM_SOUND.orbital.hit).toBe(CLAIM.BUILD_AT);
    expect(FILM_SOUND.terraformer2.hit).toBe(DAWN.WAVE_AT);
    expect(FILM_SOUND.sunforge.hit).toBe(FORGE.JETS_AT);
    expect(FILM_SOUND.surface.hit).toBe(RIVER.SEA_AT);
    expect(FILM_SOUND.starchart.hit).toBeCloseTo(CHART.NOVA_AT + LEAD);
    expect(FILM_SOUND.signal.hit).toBe(SIGNAL.COLLAPSE_AT);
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
  it("a skipped outro goes on at the score's calm end, after the big moment, with music left under the Debrief", () => {
    for (const [id, end] of [["homecoming", HOMEWARD.DEBRIEF_AT], ["orbital", CLAIM.DEBRIEF_AT], ["terraformer2", DAWN.DEBRIEF_AT], ["sunforge", FORGE.DEBRIEF_AT], ["surface", RIVER.DEBRIEF_AT], ["starchart", LEAP.DEBRIEF_AT]] as const) {
      expect(FILM_SOUND[id].skipTo).toBeGreaterThan(FILM_SOUND[id].hit);
      expect(FILM_SOUND[id].skipTo).toBeCloseTo(end, 0);
    }
  });
  it("two scores each for Terraformer 2.0, Sunforge and Surface Terraform, picked at random", () => {
    expect(SOUNDS["music-film-terraformer2"]).toHaveLength(2);
    expect(SOUNDS["music-film-sunforge"]).toHaveLength(2);
    expect(SOUNDS["music-film-surface"]).toHaveLength(2);
  });
  it("Surface Terraform's river is deep in the back, grows as the water runs and is full on the flight down it", () => {
    const f = FILM_SOUND.surface;
    const river = f.beds.find((b) => b.file === "ambient-film-river")!;
    expect(river.from).toBeCloseTo(6.6); // the water starts to run (WATER_AT)
    expect(river.from + river.fadeIn).toBeLessThan(RIVER.FLIGHT_AT); // all there before the camera sets off down the river
    expect(river.to - river.fadeOut).toBeCloseTo(14.8); // the canyon opens on the sea (RIVER.SEA_AT)
    expect(river.db).toBeLessThan(0);
    // The sea's own sound does not cover the river: it comes up as the canyon opens.
    const sea = f.beds.find((b) => b.file === "ambient-film-sea")!;
    expect(sea.from).toBeGreaterThan(RIVER.FLIGHT_AT);
    expect(sea.from).toBeLessThan(RIVER.SEA_AT);
  });
  it("Surface Terraform's rain is heard while it is on screen", () => {
    const rain = FILM_SOUND.surface.beds.find((b) => b.file === "ambient-film-rain")!;
    expect(SOUNDS["ambient-film-rain"]).toHaveLength(1);
    expect(rain.from).toBeCloseTo(RAIN[0]);
    expect(rain.from + rain.fadeIn).toBeCloseTo(RAIN[1]);
    expect(rain.to).toBeCloseTo(RAIN[2]);
  });
  it("the short intro has the end of the main intro's score, its big moment on the burn", () => {
    const b = intro2.intro.burn!;
    expect(b.scoreAt).toBe(FILM_SOUND.intro.hit);
    expect(b.at).toBeGreaterThan(0.2);
    expect(b.at).toBeLessThan(intro2.intro.shortSeconds / 2);
  });
  it("the films' backgrounds are never picked as the ship's ambience in play", () => {
    expect(BEDS().some((f) => f.includes("film"))).toBe(false);
  });
});
