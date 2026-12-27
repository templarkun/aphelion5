/** The small lore lines scattered through the game (designer 2026-12-27; words in briefing/content.ts). */
import { expect, test } from "vitest";
import { loadGameData } from "../../src/data/nodeLoad.js";
import { UNIT_TYPES } from "../../src/data/units.js";
import { CAMPAIGN_LORE, expeditionLog, TYPE_LORE } from "../../src/web/briefing/content.js";
import { sampleStats } from "../../src/web/outro/stats.js";

const data = loadGameData();

test("every unit type has its line, short enough for the foot of a card", () => {
  for (const t of UNIT_TYPES) expect(TYPE_LORE[t]?.length ?? 0, t).toBeGreaterThan(0);
  for (const [t, line] of Object.entries(TYPE_LORE)) expect(line.length, t).toBeLessThanOrEqual(80);
});

test("Campaign 1 has one log entry per mission number; only the last breaks off", () => {
  const numbers = [...new Set(data.campaigns.find((c) => c.prefix === "C1")!.missions.map((m) => m.number))];
  expect(CAMPAIGN_LORE.C1!.logs).toHaveLength(numbers.length);
  expect(numbers.filter((n) => expeditionLog("C1", n)?.last)).toEqual([Math.max(...numbers)]);
  // A Campaign without a log (one made in the editor), or no mission yet: no line.
  expect(expeditionLog("C99", 1)).toBeUndefined();
  expect(expeditionLog("C1", undefined)).toBeUndefined();
});

test("the Debrief's last line follows how the Campaign ended", () => {
  const { won, lost } = CAMPAIGN_LORE.C1!.epilogue!;
  expect(sampleStats(data, "C1", "V1").epilogue).toBe(won);
  expect(sampleStats(data, "C1", "V1", "lost").epilogue).toBe(lost);
  expect(sampleStats(data, "C1", "V1", "conceded").epilogue).toBe(lost);
});
