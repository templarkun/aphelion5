// Unit art, test batch (designer 2026-12-26): four styles for nineteen units (six more 2026-12-28 with ElevenLabs gpt-image-2.6-sunburst; eight more in Insignia only, 2026-12-28) (more 2026-12-27; Miniatures removed), chosen in Features.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FEATURE_ROWS, features } from "../../src/web/features.js";
import { artTileColour, BOT_ART_TILE, briefingArt, unitArtBox, unitArtIds, unitArtUrl } from "../../src/web/unitArt.js";
import { tokenArtKeys, tokenArtUrl } from "../../src/web/tokenArt.js";
import { TOKEN_LIGHTS, isTokenLight } from "../../src/web/tokenLights.js";
import { piecesOf } from "../../src/web/unitMarks.js";

const STYLES = ["insignia", "painted", "insignia2", "painted2"] as const; // Miniatures removed 2026-12-27
const UNITS = ["B_01", "B_02", "B_03", "F_01", "F_24", "G_01", "G_06", "G_09", "G_20", "G_22", "M_01", "M_02", "M_03", "M_04", "O_01", "P_15", "S_08", "S_12", "S_25"];
// Insignia only (designer 2026-12-28): eight more units
const INSIGNIA_ONLY = ["F_04", "F_09", "F_22", "P_04", "P_07", "P_11", "S_19", "S_24"];
const unitsOf = (s: string) => (s === "insignia" ? [...UNITS, ...INSIGNIA_ONLY].sort() : UNITS);

describe("unit art test batch", () => {
  it("is a Features row with today's tile first and the default", () => {
    const row = FEATURE_ROWS.find((r) => r.key === "unitArt")!;
    expect(row.list.map((x) => x.id)).toEqual(["none", ...STYLES]);
    expect(features().unitArt).toBe("none");
  });

  it("has the nineteen units in every style, and nothing for None or other units", () => {
    for (const s of STYLES) {
      expect(unitArtIds(s)).toEqual(unitsOf(s));
      for (const u of unitsOf(s)) {
        expect(unitArtUrl(s, u)).toBeTruthy();
        // a real WebP, square 384 px
        const b = readFileSync(`art/units/${s}/${u}.webp`);
        expect(b.subarray(8, 12).toString()).toBe("WEBP");
      }
    }
    expect(unitArtUrl("none", "M_01")).toBeUndefined();
    expect(unitArtUrl("painted", "S_01")).toBeUndefined();
    expect(existsSync("art/units/prompts.md")).toBe(true);
  });

  it("shows Painted on the briefing screens while Features says None (designer 2026-12-27)", () => {
    expect(features().unitArt).toBe("none");
    expect(briefingArt()).toBe("painted");
  });

  it("sits inside the tile, a little low, clear of the Level badge, upright", () => {
    const b = unitArtBox(50);
    expect(b.side / 2 + Math.abs(b.dy)).toBeLessThan(50 * 0.9 * 1.05);
    expect(b.dy).toBeGreaterThan(0);
    expect(b.turns).toBe(false);
    expect(b.clip).toBe(false);
  });

  it("every Flare picture sits in the middle of the tile (no Level badge), in every style", () => {
    for (const s of ["insignia", "painted", "insignia2", "painted2"] as const) {
      for (const id of ["F_01", "F_24", "F_99"]) {
        const b = unitArtBox(50, s, id);
        expect(b.dx).toBe(0);
        expect(b.dy).toBe(0);
      }
    }
    expect(unitArtBox(50, "painted", "S_08").dy).toBeGreaterThan(0);
  });

  it("Bots get a lighter grey tile in every picture style, other types keep theirs, None changes nothing", () => {
    for (const s of ["insignia", "painted", "insignia2", "painted2"] as const) {
      expect(artTileColour("Bot", s, 0xe8e6e1)).toBe(BOT_ART_TILE);
      expect(artTileColour("Mecha", s, 0xf0913a)).toBe(0xf0913a);
    }
    expect(artTileColour("Bot", "none", 0xe8e6e1)).toBe(0xe8e6e1);
  });

  it("Insignia 2 and Painted 2 pictures have a see-through background (the tile's colour shows)", async () => {
    const { readFileSync } = await import("node:fs");
    for (const s of ["insignia2", "painted2"]) {
      for (const id of unitArtIds(s as never)) {
        const buf = readFileSync(`art/units/${s}/${id}.webp`);
        // a WebP with an alpha channel carries an ALPH chunk (or VP8L with alpha)
        expect(buf.includes(Buffer.from("ALPH")) || buf.includes(Buffer.from("VP8L"))).toBe(true);
      }
    }
  });

  it("Insignia 2 and Painted 2 cover the whole plate and are cut to it", () => {
    for (const s of ["insignia2", "painted2"] as const) {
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
  it("offers Original, six animated tokens and four pictures for each token, Original the default; the bottom row by default", () => {
    for (const k of ["boostLook", "shieldLook", "damageLook"] as const) {
      const row = FEATURE_ROWS.find((r) => r.key === k)!;
      expect(row.list.map((x) => x.id)).toEqual(["original", ...TOKEN_LIGHTS[k.slice(0, -4) as keyof typeof TOKEN_LIGHTS], "1", "2", "3", "4"]);
      expect(TOKEN_LIGHTS[k.slice(0, -4) as keyof typeof TOKEN_LIGHTS].every(isTokenLight)).toBe(true);
      expect(features()[k]).toBe("original");
    }
    expect(features().tokenPlace).toBe("bottom");
  });

  it("has every picture, and none for Original", () => {
    const keys = ["boost", "damage", "shield"].flatMap((k) => [1, 2, 3, 4].map((i) => `${k}_${i}`));
    expect(tokenArtKeys()).toEqual(keys);
    for (const k of keys) expect(readFileSync(`art/tokens/${k}.webp`).subarray(8, 12).toString()).toBe("WEBP");
    expect(tokenArtUrl("shield", "original")).toBeUndefined();
    expect(tokenArtUrl("damage", "4")).toBeTruthy();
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
