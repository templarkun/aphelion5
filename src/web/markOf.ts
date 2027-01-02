/**
 * Which animated symbol stands for a choice made on the Field (Feature `choiceLook`, SectorMarks.tsx),
 * worked out from the question's words. Plain text only (also used by the tests).
 */

import { verbOf } from "./askWords.js";

export type MarkKind =
  | "damage" | "destroy" | "fuse"
  | "boost" | "bio" | "repair" | "ready"
  | "put" | "take" | "bottom" | "lift" | "move" | "jump" | "teleport" | "swap"
  | "reveal" | "look" | "resolve" | "remove" | "choose";

export interface Mark {
  kind: MarkKind;
  /** The amount inside a target ("2"); none: an open target. */
  amount?: string;
  /** The unit put there ("Allied Drop: place M_01 on ..."). */
  unitId?: string;
  /** Words under the symbol, only where no symbol says it. */
  words?: string;
}

const BY_LABEL: Record<string, MarkKind> = {
  Repair: "repair", Destroy: "destroy", Discard: "destroy", Attack: "damage", "Bio-shield": "bio", Boost: "boost",
  "Remove Barrier": "remove", "Remove Alert": "remove", Swap: "swap", Teleport: "teleport", Move: "move",
  Tick: "fuse", Mortar: "fuse", Feedback: "fuse", "Goes off": "fuse", "To the bottom": "bottom", Resolve: "resolve",
  Reveal: "reveal", Look: "look", "Jump here": "jump", Take: "take", "Put here": "put", "Make ready": "ready", "+1": "boost",
};
/** Questions whose own words only say "choose", and what their card then does. */
const LOOKS = /^(V\d_BAY3|C\d_ORDER_3|Deep Scan Probe|Core Drill|Debris Sifter)\b/;
const ONE_DAMAGE = /^(Shrapnel Detonation|Arc Cannon)\b/;

export function markOf(prompt: string, label: string, onUnit: boolean): Mark {
  const dmg = /(\d+|X) damage/.exec(label);
  if (dmg) return { kind: "damage", amount: dmg[1]! };
  const kind = BY_LABEL[label];
  if (kind === "move" && onUnit) return { kind: "lift" };
  if (kind === "put") {
    const unitId = /\bplace ([A-Z]_\d\d)\b/.exec(prompt)?.[1];
    return unitId ? { kind, unitId } : { kind };
  }
  if (kind) return { kind };
  if (/^Choose\b/.test(label)) {
    if (LOOKS.test(prompt)) return { kind: "look" };
    if (ONE_DAMAGE.test(prompt)) return { kind: "damage", amount: "1" };
    return { kind: "choose" };
  }
  // An answer with words of its own ("Gain 2 energy"): its symbol if it has one, else the words.
  const own = verbOf(label).label;
  return own === label || own === "Choose" ? { kind: "choose", words: label } : { ...markOf(label, own, onUnit), words: label };
}
