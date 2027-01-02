// Unit art (designer 2026-12-26): six styles since 2026-12-30, kept apart by where the pictures were made (ChatGPT or ElevenLabs), chosen in Features.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { FEATURE_ROWS, features, loadFeatures, setFeatures } from "../../src/web/features.js";
import { artTileColour, BOT_ART_TILE, briefingArt, unitArtBox, unitArtIds, unitArtUrl } from "../../src/web/unitArt.js";
import { tokenArtKeys, tokenArtUrl } from "../../src/web/tokenArt.js";
import { FAMILIES, TOKEN_LIGHTS } from "../../src/web/tokenLights.js";
import { piecesOf, strengthGroups } from "../../src/web/unitMarks.js";

// Six styles (designer 2026-12-30), kept apart by where the pictures were made; Painted GPT and Painted Labs removed 2027-01-02.
const STYLES = ["insignia", "painted", "insignia-gpt", "insignia-labs"] as const;
const FILLS = ["insignia-gpt", "insignia-labs"] as const;
// ElevenLabs gpt-image-2.6-sunburst: batch 7 (2026-12-28) in every ElevenLabs style
const LABS = ["B_01", "B_02", "G_06", "G_09", "M_03", "S_25"];
// ChatGPT on the designer's PC (2026-12-26 / 27): the GPT styles
const GPT = ["B_03", "F_01", "F_24", "G_01", "G_20", "G_22", "M_01", "M_02", "M_04", "O_01", "P_15", "S_08", "S_12",
  // batch 11 (2026-12-31)
  "G_04", "G_06", "G_25", "P_04", "P_05", "P_07", "S_01", "S_11", "S_24"];
// batch 8 (Insignia only) and batch 9 (S_08, B_03, F_01 in Insignia and Painted)
const BATCH8 = ["F_04", "F_09", "F_22", "G_20", "M_01", "M_02", "M_04", "P_04", "P_07", "P_11", "S_19", "S_24"];
const BATCH9 = ["B_03", "F_01", "S_08"];
// Batch 10 (2026-12-31): ElevenLabs, per style as the designer listed them
const B10_INSIGNIA = ["S_12"];
const B10_PAINTED = ["M_01", "M_02", "M_04"];
const B10_LABS = ["B_03", "M_01", "M_02", "M_04", "S_12"];
// Batch 11 (2026-12-31): every one of 15 units in every style where it was missing
const B11_INSIGNIA = ["G_04", "G_22", "G_25", "P_05", "P_15", "S_01", "S_11"];
const B11_PAINTED = ["G_04", "G_20", "G_22", "G_25", "P_04", "P_05", "P_07", "P_15", "S_01", "S_11", "S_12", "S_24"];
const B11_LABS = ["F_01", "G_04", "G_20", "G_22", "G_25", "P_04", "P_05", "P_07", "P_15", "S_01", "S_08", "S_11", "S_24"];
// Batch 12 (2027-01-01): O_01 in the four ElevenLabs styles (S_01, M_02, P_07 redrawn in Painted)
const B12 = ["O_01"];
// Since 2027-01-02 every style is drawn with ChatGPT on the designer's PC (the ElevenLabs prompts and method): batches 14-16
const B14: Record<string, string[]> = {
  insignia: ["F_08", "F_11", "F_24", "G_05"],
  painted: ["F_24", "G_05"],
  "insignia-gpt": ["F_04", "F_08", "F_09", "F_11", "F_22", "G_05", "G_09"],
  "insignia-labs": ["G_05"],
};
const B15: Record<string, string[]> = {
  insignia: ["G_01", "G_02", "G_03", "G_07", "G_08"],
  painted: ["G_01", "G_02", "G_03", "G_07", "G_08"],
  "insignia-gpt": ["G_02", "G_03", "G_07", "G_08"],
  "insignia-labs": ["G_01", "G_02", "G_03", "G_07", "G_08"],
};
const CAMPAIGN_GYROS = ["G_24", "G_26", "G_28", "G_29", "G_30"]; // every style
const B16: Record<string, string[]> = {
  insignia: ["F_12", "F_25"],
  painted: ["F_04", "F_08", "F_09", "F_11", "F_12", "F_25"],
  "insignia-gpt": ["F_12", "F_25"],
  "insignia-labs": ["F_04", "F_08", "F_09", "F_11", "F_12", "F_22", "F_24", "F_25"],
};
/** Sleepers of batch 16: every style (P_11's Insignia is batch 8's). */
const SLEEPERS = ["P_01", "P_02", "P_03", "P_06", "P_08", "P_09", "P_10", "P_11", "P_12", "P_13", "P_17", "P_18", "P_19", "P_22", "P_24"];
/** Drawn in some styles so far (the rest follow). */
const SOME: Record<string, string[]> = {
  insignia: ["P_14", "P_16"],
  painted: ["P_16"],
  "insignia-gpt": ["P_16"],
  "insignia-labs": ["P_14"],
};
const unitsOf = (s: string) =>
  [...B14[s]!, ...B15[s]!, ...B16[s]!, ...CAMPAIGN_GYROS, ...SOME[s]!, ...SLEEPERS.filter((u) => !(s === "insignia" && u === "P_11")), ...(s === "insignia" ? [...LABS, ...BATCH8, ...BATCH9, ...B10_INSIGNIA, ...B11_INSIGNIA, ...B12]
    : s === "painted" ? [...LABS, ...BATCH9, ...B10_PAINTED, ...B11_PAINTED, ...B12]
    : s.endsWith("-gpt") ? GPT : [...LABS, ...B10_LABS, ...B11_LABS, ...B12])].sort();

describe("unit art test batch", () => {
  it("is a Features row with today's tile first; Painted is the default (designer 2027-01-02)", () => {
    const row = FEATURE_ROWS.find((r) => r.key === "unitArt")!;
    expect(row.list.map((x) => x.id)).toEqual(["none", ...STYLES]);
    expect(features().unitArt).toBe("painted");
    // None stored before 2027-01-02 (with every other choice) reads as Painted once; chosen since, it stays None
    for (const [v, now] of [[undefined, "painted"], [2, "painted"], [3, "none"]] as const) {
      vi.stubGlobal("localStorage", { getItem: (k: string) => (k === "aphelion5.features" ? JSON.stringify({ unitArt: "none", v }) : null) });
      expect(loadFeatures().unitArt).toBe(now);
    }
    vi.unstubAllGlobals();
  });

  it("reads a stored Insignia 2 / Painted 2 as the GPT styles, and keeps the replaced pictures out of the game", () => {
    for (const [old, now] of [["insignia2", "insignia-gpt"], ["painted2", "painted"], ["miniature", "painted"], ["painted-gpt", "painted"], ["painted-labs", "painted"], ["painted", "painted"], ["insignia", "insignia"]]) {
      vi.stubGlobal("localStorage", { getItem: (k: string) => (k === "aphelion5.features" ? JSON.stringify({ unitArt: old }) : null) });
      expect(loadFeatures().unitArt).toBe(now);
    }
    vi.unstubAllGlobals();
    expect(existsSync("art/units-old/insignia/S_12-chatgpt.webp")).toBe(true);
  });

  it("has its own units in every style, and nothing for None or other units", () => {
    for (const s of STYLES) {
      expect(unitArtIds(s)).toEqual(unitsOf(s));
      for (const u of unitsOf(s)) {
        expect(unitArtUrl(s, u)).toMatch(/\.webp$/); // a file of its own beside the page, not packed into it (2027-01-02)
        // a real WebP, square 384 px
        const b = readFileSync(`art/units/${s}/${u}.webp`);
        expect(b.subarray(8, 12).toString()).toBe("WEBP");
      }
    }
    expect(unitArtUrl("none", "M_01")).toBeUndefined();
    expect(unitArtUrl("painted", "P_99")).toBeUndefined();
    // the two removed styles have no pictures left (designer 2027-01-02)
    expect(existsSync("art/units/painted-gpt")).toBe(false);
    expect(existsSync("art/units/painted-labs")).toBe(false);
    expect(existsSync("art/units/prompts.md")).toBe(true);
  });

  it("shows P_07 A (Painted's own) or B in Painted while the designer chooses (2027-01-02)", () => {
    expect(features().p07).toBe("a");
    expect(existsSync("art/p07/B.webp")).toBe(true);
    const a = unitArtUrl("painted", "P_07");
    const ins = unitArtUrl("insignia", "P_07");
    expect(a).toBeTruthy();
    setFeatures({ p07: "b" });
    const b = unitArtUrl("painted", "P_07");
    expect(b).toBeTruthy();
    expect(b).not.toBe(a);
    expect(unitArtUrl("insignia", "P_07")).toBe(ins); // only in Painted
    expect(unitArtUrl("painted", "S_01")).toBeTruthy(); // other units untouched
    setFeatures({ p07: "a" });
    expect(unitArtUrl("painted", "P_07")).toBe(a);
  });

  it("shows Painted on the briefing screens, the default style since 2027-01-02, and while Features says None", () => {
    expect(features().unitArt).toBe("painted");
    expect(briefingArt()).toBe("painted");
    setFeatures({ unitArt: "none" });
    expect(briefingArt()).toBe("painted");
    setFeatures({ unitArt: "painted" });
  });

  it("sits inside the tile, a little low, clear of the Level badge, upright", () => {
    const b = unitArtBox(50);
    expect(b.side / 2 + Math.abs(b.dy)).toBeLessThan(50 * 0.9 * 1.05);
    expect(b.dy).toBeGreaterThan(0);
    expect(b.turns).toBe(false);
    expect(b.clip).toBe(false);
  });

  it("every Flare picture sits in the middle of the tile (no Level badge), in every style", () => {
    for (const s of STYLES) {
      for (const id of ["F_01", "F_24", "F_99"]) {
        const b = unitArtBox(50, s, id);
        expect(b.dx).toBe(0);
        expect(b.dy).toBe(0);
      }
    }
    expect(unitArtBox(50, "insignia", "S_08").dy).toBeGreaterThan(0);
  });

  it("Bots get a lighter grey tile in every picture style, other types keep theirs, None changes nothing", () => {
    for (const s of STYLES) {
      expect(artTileColour("Bot", s, 0xe8e6e1)).toBe(BOT_ART_TILE);
      expect(artTileColour("Mecha", s, 0xf0913a)).toBe(0xf0913a);
    }
    expect(artTileColour("Bot", "none", 0xe8e6e1)).toBe(0xe8e6e1);
  });

  it("GPT and Labs pictures have a see-through background (the tile's colour shows)", async () => {
    const { readFileSync } = await import("node:fs");
    for (const s of FILLS) {
      for (const id of unitArtIds(s as never)) {
        const buf = readFileSync(`art/units/${s}/${id}.webp`);
        // a WebP with an alpha channel carries an ALPH chunk (or VP8L with alpha)
        expect(buf.includes(Buffer.from("ALPH")) || buf.includes(Buffer.from("VP8L"))).toBe(true);
      }
    }
  });

  it("GPT and Labs cover the whole plate and are cut to it", () => {
    for (const s of FILLS) {
      const c = unitArtBox(50, s);
      expect(c.clip).toBe(true);
      expect(c.turns).toBe(false);
      // the square's half side reaches past the plate's corners (radius 0.9 size)
      expect(c.side / 2).toBeGreaterThanOrEqual(50 * 0.9);
    }
  });
});

// Token looks and place (designer 2026-12-26, later): four ChatGPT pictures per token, a bottom row.
describe("token looks and place", () => {
  // CHANGED 2027-01-02 (designer): one family for Strength, Shields and Damage; the looks he listed are gone.
  it("offers families of three matching pieces, and the looks that are left in a Mixed set", () => {
    const ids = (k: string) => FEATURE_ROWS.find((r) => r.key === k)!.list.map((x) => x.id);
    expect(ids("tokenSet")).toEqual([...FAMILIES, "mixed"]);
    expect(ids("boostLook")).toEqual([...TOKEN_LIGHTS.boost]);
    expect(ids("shieldLook")).toEqual([...TOKEN_LIGHTS.shield]);
    expect(ids("damageLook")).toEqual([...TOKEN_LIGHTS.damage, "1", "2"]);
    expect(features().tokenSet).toBe("diamond");
    expect(features().tokenPlace).toBe("bottom");
  });

  it("reads a removed look that was stored as one that is left, and keeps one that is", () => {
    const old = globalThis.localStorage;
    const store = (v: object) => Object.defineProperty(globalThis, "localStorage", { value: { getItem: () => JSON.stringify(v) }, configurable: true });
    const ids = (k: string) => FEATURE_ROWS.find((r) => r.key === k)!.list.map((x) => x.id as string);
    try {
      for (const gone of ["original", "bolt", "plasmabead", "turbine", "buckler", "gate", "breachhole", "leak", "burr", "3", "4"]) {
        store({ boostLook: gone, shieldLook: gone, damageLook: gone, v: 3 });
        const f = loadFeatures();
        expect(f.tokenSet).toBe("diamond");
        for (const k of ["boostLook", "shieldLook", "damageLook"] as const) expect(ids(k)).toContain(f[k]);
      }
      store({ tokenSet: "mixed", boostLook: "ingot", shieldLook: "1", damageLook: "2", v: 3 });
      expect(loadFeatures()).toMatchObject({ tokenSet: "mixed", boostLook: "ingot", shieldLook: "crystal", damageLook: "2" });
    } finally {
      Object.defineProperty(globalThis, "localStorage", { value: old, configurable: true });
    }
  });

  it("has the two pictures that are left, and none for an animated look", () => {
    expect(tokenArtKeys()).toEqual(["damage_1", "damage_2"]);
    for (const k of tokenArtKeys()) expect(readFileSync(`art/tokens/${k}.webp`).subarray(8, 12).toString()).toBe("WEBP");
    expect(tokenArtUrl("shield", "crystal")).toBeUndefined();
    expect(tokenArtUrl("damage", "2")).toBeTruthy();
  });

  it("shows one icon for each point of Strength: a Boost is not counted twice (3.3, 6.2)", () => {
    const g = (s: number | undefined, t: { shield?: number; bioShield?: number; damage?: number }) => strengthGroups(s, { shield: 0, bioShield: 0, damage: 0, ...t }).map((x) => `${x.n} ${x.kind}`);
    expect(g(1, {})).toEqual(["1 boost"]);
    expect(g(2, { shield: 1 })).toEqual(["1 boost", "1 shield"]); // a Level 1 unit Boosted once: two icons
    expect(g(4, { shield: 1, bioShield: 1 })).toEqual(["2 boost", "1 shield", "1 bio"]);
    expect(g(1, { damage: 2 })).toEqual(["1 boost", "2 damage"]); // Level 3 with 2 Damage: three icons, two broken
    expect(g(undefined, {})).toEqual([]);
  });

  it("keeps the bottom row to five pieces: a kind with several becomes one numbered piece, biggest first", () => {
    const n = (g: { kind: "boost" | "shield" | "bio" | "damage"; n: number }[]) => piecesOf(g, 5);
    expect(n([{ kind: "boost", n: 3 }, { kind: "shield", n: 2 }]).length).toBe(5);
    const many = n([{ kind: "boost", n: 4 }, { kind: "shield", n: 2 }]);
    expect(many.map((p) => [p.kind, p.n, p.big])).toEqual([["boost", 4, true], ["shield", 1, false], ["shield", 1, false]]);
    const lots = n([{ kind: "boost", n: 7 }, { kind: "damage", n: 5 }]);
    expect(lots.map((p) => p.n)).toEqual([7, 5]);
    expect(n([{ kind: "boost", n: 1 }]).length).toBe(1);
  });
});
