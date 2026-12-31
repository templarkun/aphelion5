// The gameplay's sounds (2026-12-25): the list, their files, and the packs they travel in.
import { readFileSync, readdirSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SOUNDS, unpackedAhead } from "../../src/web/sound.js";
import { FILES, PARTS, soundBytes } from "../../src/web/soundFiles.js";
import { GAME_SOUNDS, GAME_SOUND_NAMES } from "../../src/web/soundList.js";

afterEach(() => vi.unstubAllGlobals());

describe("the gameplay's sounds", () => {
  it("every one is listed once, says where it is used, and has a version left (the designer picks which stay)", () => {
    expect(new Set(GAME_SOUND_NAMES).size).toBe(GAME_SOUND_NAMES.length);
    for (const s of GAME_SOUNDS.flatMap((g) => g.sounds)) {
      expect(s.where.length, s.name).toBeGreaterThan(5);
      expect(SOUNDS[`sfx-${s.name}`]?.length ?? 0, s.name).toBeGreaterThanOrEqual(1);
    }
  });
  it("the packs hold exactly the small copies, byte for byte (npm run build:packs)", () => {
    const files = readdirSync("art/audio/game").filter((f) => f.endsWith(".mp3"));
    expect(Object.keys(PARTS).sort()).toEqual(files.map((f) => f.replace(/\.mp3$/, "")).sort());
    const packs = Object.fromEntries(GAME_SOUNDS.map((g) => [g.pack, readFileSync(`art/audio/packs/pack-${g.pack}.mp3`)]));
    for (const f of files) {
      const [pack, from, to] = PARTS[f.replace(/\.mp3$/, "")]!;
      expect(packs[pack]!.subarray(from, to).equals(readFileSync(`art/audio/game/${f}`)), f).toBe(true);
    }
  });
  it("a pack is fetched once for all its sounds, and each gets its own bytes", async () => {
    const fetched: string[] = [];
    vi.stubGlobal("fetch", async (u: string) => {
      fetched.push(u);
      return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array(3_000_000).map((_, i) => i % 251).buffer };
    });
    const [a, b] = ["sfx-tap", "sfx-back"];
    const x = new Uint8Array((await soundBytes(a!))!);
    const y = new Uint8Array((await soundBytes(b!))!);
    expect(fetched).toEqual([FILES[a!]]);
    expect(x.length).toBe(PARTS[a!]![2] - PARTS[a!]![1]);
    expect(y[0]).toBe(PARTS[b!]![1] % 251);
  });
  it("two versions of each are unpacked ahead, the rest when first played", () => {
    expect(["sfx-hit", "sfx-hit-10", "sfx-hit-3", "music-theme", "ambient-field", "ambient-film-rain"].map(unpackedAhead)).toEqual([true, true, false, false, true, false]);
  });
  it("every one is played somewhere in the game's screen", () => {
    const code = (readdirSync("src/web", { recursive: true }) as string[])
      .filter((f) => /\.tsx?$/.test(f) && !/soundList|generated/.test(f))
      .map((f) => readFileSync(`src/web/${f}`, "utf8"))
      .join("\n");
    // Named by the unit's type or the Module's colour: `shot-${type}`, `module-${colour}`.
    expect(code).toContain("`shot-${");
    expect(code).toContain("`module-${");
    for (const n of GAME_SOUND_NAMES) if (!/^(shot|module)-/.test(n)) expect(code.includes(`"${n}"`), n).toBe(true);
  });
});
