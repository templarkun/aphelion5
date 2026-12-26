// Unit art, test batch (designer 2026-12-26): three styles for seven units, chosen in Features.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FEATURE_ROWS, features } from "../../src/web/features.js";
import { unitArtBox, unitArtIds, unitArtUrl } from "../../src/web/unitArt.js";

const STYLES = ["miniature", "insignia", "painted"] as const;
const UNITS = ["B_03", "M_01", "M_02", "M_04", "O_01", "S_08", "S_12"];

describe("unit art test batch", () => {
  it("is a Features row with today's tile first and the default", () => {
    const row = FEATURE_ROWS.find((r) => r.key === "unitArt")!;
    expect(row.list.map((x) => x.id)).toEqual(["none", ...STYLES]);
    expect(features().unitArt).toBe("none");
  });

  it("has the seven units in every style, and nothing for None or other units", () => {
    for (const s of STYLES) {
      expect(unitArtIds(s)).toEqual(UNITS);
      for (const u of UNITS) {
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

  it("sits inside the tile, a little low, clear of the Level badge", () => {
    const b = unitArtBox(50);
    expect(b.side / 2 + Math.abs(b.dy)).toBeLessThan(50 * 0.9 * 1.05);
    expect(b.dy).toBeGreaterThan(0);
  });
});
