/**
 * Words and placeholders of the command briefing that are NOT rules and not in the data files:
 * sector designations, lore snippets, difficulty ratings, the words of the intro (in IntroSequence.tsx), and the empty places kept for Campaigns,
 * Companies and expansion modules still to come. The designer can change any line here freely.
 */

import type { UnitType } from "../../data/units.js";

export interface CampaignLore {
  /** Shown in place of "Campaign 1". */
  title: string;
  sector: string;
  lore: string;
  /** 1-5, shown as pips. A placeholder until the designer rates each Campaign. */
  difficulty: number;
  /**
   * The first expedition's log, one entry per mission number (alternative routes share one): small
   * print at the foot of the game's Menu, for players to stumble on (designer 2026-12-27).
   */
  logs?: string[];
  /** One quiet line at the end of the Debrief, by how the Campaign ended (conceded counts as lost). */
  epilogue?: { won: string; lost: string };
}

/** By Campaign prefix. A Campaign in the data with no entry here uses FALLBACK_LORE. */
export const CAMPAIGN_LORE: Record<string, CampaignLore> = {
  C1: {
    title: "Campaign 1",
    sector: "SECTOR A5-01",
    lore: "The Field went dark without a word. Under every tile something waits: Bots, Sentinels, the slow fire of Flares. Take your Company in, break the Alpha line, and bring the Flagship home.",
    difficulty: 2,
    logs: [
      "We are down. The Bots are unpacked and working. Not one star in the sky.",
      "Something huge stands out on the plain. It was here long before us.",
      "There are shapes on the ridge. They turn when we turn.",
      "The ground tore open today, and every watch in the camp slowed to a crawl.",
      "We tried to call home. The Field does not let a voice out either.",
      "We are leaving the Bots where they stand. They will not know we are gone.",
      "If you can hear this: there was a sky here once. Bring it",
    ],
    epilogue: {
      won: "Aphelion 5 is back on the charts, under your name.",
      lost: "The Field is dark again. Your Mecha are still down there.",
    },
  },
};
export const FALLBACK_LORE: CampaignLore = { title: "", sector: "SECTOR UNCHARTED", lore: "No briefing on file.", difficulty: 3 };

/** The log entry found during a mission; the last one breaks off. */
export function expeditionLog(prefix: string, mission: number | undefined): { n: number; text: string; last: boolean } | undefined {
  const logs = CAMPAIGN_LORE[prefix]?.logs;
  const text = mission === undefined ? undefined : logs?.[mission - 1];
  return text ? { n: mission!, text, last: mission === logs!.length } : undefined;
}

/**
 * One line of lore per unit type, small at the foot of its card on the Command Deck (not in play,
 * where the card is read for its rules). No line may read like a rule.
 */
export const TYPE_LORE: Partial<Record<UnitType, string>> = {
  Bot: "Left by the first expedition. Nobody came back for them.",
  Sentinel: "It took root where the Omega landed, and it has been watching ever since.",
  Flare: "When one tears through the ground, a heartbeat lasts long enough to fight in.",
  Sleeper: "Older than any record of Aphelion 5. It did not ask for this war.",
  Gyro: "Still spinning. Nobody knows what for.",
  Mecha: "Dropped from orbit into the dark. It goes in first.",
  Omega: "Where they landed, the light went out.",
};

/** How many Campaign places the selection shows (8 planned); the rest are locked placeholders. */
export const CAMPAIGN_SLOTS = 8;
/** How many Company places (4-5 planned). */
export const COMPANY_SLOTS = 5;
/** How many expansion sockets (up to 6 planned). */
export const EXPANSION_SLOTS = 6;

/** Short text for each expansion module (the rules are in the Expansion file). */
export const EXPANSION_INFO: Record<string, { code: string; name: string; text: string }> = {
  heat: {
    code: "HX-01",
    name: "Heat",
    text: "Start every mission with 10 Heat tokens. Pay 1 for a Heat Wave: 1 damage to one Bot. Overclock a Module to gain Heat back.",
  },
};
