/** The Soundbooth (designer 2026-12-29): its list is the game's sounds, its changes are obeyed and copied. */
import { existsSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const log: string[] = [];
vi.mock("../../src/web/sound.js", async (o) => ({ ...((await o()) as object), sfx: (n: string, q?: { film?: boolean }) => void (q?.film ? log.push(`film:${n}`) : log.push(n)) }));

import { GALLERY_ITEMS } from "../../src/web/briefing/gallery.js";
import { DEMOS } from "../../src/web/battle/demos.js";
import { KILL_FILMS } from "../../src/web/celebrate/hd/films.js";
import { WIN_FILMS } from "../../src/web/celebrate/hd/winFilms.js";
import { KILL_PIECES, SALVAGE_PIECES, WIN_PIECES } from "../../src/web/celebrate/pieces.js";
import { BEDS, LIFTS, ONESHOTS, OVERLOADS, STINGS, THEME, WAVES } from "../../src/web/music.js";
import { SOUNDS } from "../../src/web/sound.js";
import { BOOTH_CARDS, CELEBRATION_SOUNDS, SOUND_FX } from "../../src/web/soundBooth.js";
import { choicesEmpty, choicesText, chosen, loudness, readChoices, resetChoices, setLoudness, setNote, setOn, setSwap, soundChoices } from "../../src/web/soundChoices.js";
import { GAME_SOUNDS } from "../../src/web/soundList.js";

afterEach(() => resetChoices());

describe("the Soundbooth's list", () => {
  it("names the sounds each celebration really plays, and has a card for every one", () => {
    const set = { reach: 2, tiles: [{ d: 0 }, { d: 1.75 }], byDistance: () => [{ d: 0 }, { d: 1.75 }], cells: [] };
    for (const f of [...Object.values(KILL_FILMS), ...Object.values(WIN_FILMS)] as unknown as { id: string; sounds: (at: () => boolean, s: unknown) => void }[]) {
      log.length = 0;
      f.sounds(() => true, set);
      const played = [...new Set(log)].filter((n) => n !== "count-lock" && n !== "mission-complete");
      expect([...played].sort(), f.id).toEqual([...(CELEBRATION_SOUNDS[f.id] ?? [])].sort());
    }
    const cards = new Set(BOOTH_CARDS.map((c) => c.id));
    for (const p of [...KILL_PIECES, ...WIN_PIECES, ...SALVAGE_PIECES]) expect(CELEBRATION_SOUNDS[p.id], p.id).toBeDefined();
    for (const n of Object.values(CELEBRATION_SOUNDS).flat()) expect(cards.has(`sfx-${n}`), n).toBe(true);
  });

  it("has every gameplay sound, every piece of music and every ambience once, with files and places", () => {
    const ids = BOOTH_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of GAME_SOUNDS.flatMap((g) => g.sounds)) expect(ids).toContain(`sfx-${s.name}`);
    for (const c of BOOTH_CARDS) {
      expect(c.files.length, c.id).toBeGreaterThan(0);
      expect(c.places.length, c.id).toBeGreaterThan(0);
      if (!c.pieces) expect(c.files.map((f) => f.file).sort()).toEqual([...SOUNDS[c.id]!].sort());
    }
    const files = BOOTH_CARDS.filter((c) => c.pieces).flatMap((c) => c.files.map((f) => f.file));
    expect(files.sort()).toEqual([...WAVES(), ...OVERLOADS(), ...STINGS(), ...LIFTS(), ...BEDS(), ...ONESHOTS(), THEME].sort());
    for (const f of files) expect(existsSync(`art/${f}.mp3`) || existsSync(`art/audio/${f}.mp3`), f).toBe(true);
  });

  it("names effects that exist in the gallery (the cards play them)", () => {
    const demos = new Set(DEMOS.map((d) => d.id));
    for (const [name, fx] of Object.entries(SOUND_FX)) for (const id of fx) expect(demos.has(id), `${name}: ${id}`).toBe(true);
    const known = new Set([...DEMOS.map((d) => `fx-${d.id}`), ...[...KILL_PIECES, ...WIN_PIECES, ...SALVAGE_PIECES].map((p) => p.id), ...GALLERY_ITEMS.filter((it) => it.play.kind === "gate").map((it) => it.id)]);
    // A celebration's name is the button that plays it: one effect for each name, and none without a name.
    for (const c of BOOTH_CARDS) for (const p of c.places) {
      if (p.names) expect(p.fx?.length, c.id).toBe(p.names.length);
      else expect((p.fx ?? []).every((id) => id.startsWith("fx-")), c.id).toBe(true);
    }
    for (const id of BOOTH_CARDS.flatMap((c) => c.places.flatMap((p) => p.fx ?? []))) expect(known.has(id), id).toBe(true);
  });
});

describe("the Soundbooth's changes", () => {
  const S = { "sfx-a": ["sfx-a", "sfx-a-2", "sfx-a-3"], "sfx-b": ["sfx-b"] };
  it("leaves versions out, plays another sound, louder and quieter", () => {
    expect(chosen("sfx-a", S)).toEqual({ id: "sfx-a", files: S["sfx-a"], volume: 1 });
    setOn("sfx-a-2", false);
    setLoudness("sfx-a", 6);
    expect(chosen("sfx-a", S).files).toEqual(["sfx-a", "sfx-a-3"]);
    expect(chosen("sfx-a", S).volume).toBeCloseTo(1.995, 2);
    setSwap("sfx-a", "sfx-b");
    setLoudness("sfx-b", -12);
    expect(chosen("sfx-a", S)).toMatchObject({ id: "sfx-b", files: ["sfx-b"] });
    expect(chosen("sfx-a", S).volume).toBeCloseTo(1.995, 2);
    setOn("sfx-b", false);
    expect(chosen("sfx-b", S).files).toEqual([]);
    setLoudness("music-x", 99);
    expect(loudness("music-x")).toBeCloseTo(10 ** 0.6, 5);
    resetChoices(["sfx-a", "sfx-a-2"]);
    expect(chosen("sfx-a", S).files).toEqual(S["sfx-a"]);
    resetChoices();
    expect(choicesEmpty(soundChoices())).toBe(true);
  });

  it("copies one line per changed sound", () => {
    expect(choicesText(BOOTH_CARDS)).toBe("");
    setOn("sfx-rail-2", false);
    setLoudness("sfx-rail", 4);
    setNote("sfx-rail", "more\nbass ");
    setSwap("sfx-laser", "sfx-missile");
    setOn("music-wave-halo", false);
    setLoudness("music-wave-drift", -3);
    const lines = choicesText(BOOTH_CARDS).split("\n");
    expect(lines).toHaveLength(4);
    expect(lines[1]).toMatch(/^rail \(.+\): remove 2; 4 dB louder; note: more bass$/);
    expect(lines[2]).toMatch(/^laser \(.+\): play missile instead$/);
    expect(lines[3]).toContain('music-wave-drift "Drift" 3 dB quieter');
    expect(lines[3]).toContain('music-wave-halo "Halo" remove');
  });

  it("reads stored choices with care", () => {
    expect(choicesEmpty(readChoices("nonsense"))).toBe(true);
    expect(readChoices('{"db":{"a":99,"b":"x","c":0},"off":["f",3],"swap":{"s":"s","t":"u"},"note":{"n":" "}}')).toEqual({ db: { a: 12 }, off: ["f"], swap: { t: "u" }, note: {} });
  });

  it("never touches the outros' own sounds", async () => {
    const hooks = await import("../../src/web/briefing/soundHooks.js");
    log.length = 0;
    hooks.playVoidCollapse();
    hooks.playImplosion();
    hooks.playCelebrationSound("sky-beam");
    expect(log).toEqual(["film:void-collapse", "void-collapse", "sky-beam"]);
  });
});
