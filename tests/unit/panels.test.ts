/** The panels' pictograms and button pictures (designer 2027-01-02, "Bridge glass"). */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pictoFor } from "../../src/web/Pictogram.js";
import { bayArtName, buttonArt, orderArtName } from "../../src/web/buttonArt.js";

const text = (f: string) => readFileSync(new URL(`../../data/${f}`, import.meta.url), "utf8");
const abilities = [...text("company_vessels_structured.txt").matchAll(/^id: (V\d_BAY\d)\n.*\nability: (.+)$/gm)].map((m) => [m[1]!, m[2]!] as const);
const campaign = text("Campaign1.txt");
const orders = [
  ...[...campaign.matchAll(/^id: C1_ORDER_\d\n(?:.+\n)*?effect: (.+)$/gm)].map((m) => m[1]!),
  ...[...campaign.matchAll(/^orders: (?:\[Overload\] )?\d Command tokens?: (.+)$/gm)].map((m) => m[1]!),
];

describe("Bridge glass", () => {
  it("every Bay and Order has a pictogram of its own action, none the plain one", () => {
    expect(abilities).toHaveLength(8);
    expect(orders.length).toBeGreaterThanOrEqual(11);
    for (const t of [...abilities.map((a) => a[1]), ...orders]) expect(pictoFor(t), t).not.toBe("other");
    expect(pictoFor("Deal 1 damage to all units.")).toBe("all");
    expect(pictoFor("Take an Anomaly card.")).toBe("anomaly");
    expect(pictoFor("[Overload] Remove 1 damage from a unit.")).toBe("repair");
    expect(pictoFor("Move one unit to an adjacent Dark sector.")).toBe("move");
  });

  it("every Order of Campaign 1 finds its picture by its words", () => {
    for (const t of orders) expect(orderArtName(t), t).toBeDefined();
    expect(orderArtName("Deal 1 damage to all damaged units in one horizontal row.")).toBe("ORDER_ROW");
    expect(orderArtName("[Overload] Swap two units.")).toBe("ORDER_SWAP_TWO");
    expect(new Set(orders.map(orderArtName)).size).toBe(10);
  });

  it("the pictures are there", () => {
    const names = [...abilities.map(([id]) => bayArtName(id.slice(0, 2), Number(id.slice(-1)))), ...orders.map((t) => orderArtName(t)!)];
    for (const n of names) {
      expect(existsSync(new URL(`../../art/buttons/${n}.webp`, import.meta.url)), n).toBe(true);
      expect(buttonArt(n), n).toBeDefined();
    }
  });
});
