/**
 * The words of a question, for the screen: its title and source, the one-word tag on a tile, the
 * sectors it names. Plain text only (also used by scripts and tests outside the browser).
 */

import type { GameData } from "../data/index.js";

export type PickTone = "damage" | "boost" | "plain";

/** The sectors named in a text by their coordinates ("(1,-1)"): the screen lights them. */
export function sectorsIn(text: string): string[] {
  return [...text.matchAll(/\((-?\d+,-?\d+)\)/g)].map((m) => m[1]!);
}
/** Coordinates mean nothing on the board: the one sector meant is lit, and the text says so. */
export function plainSectors(text: string): string {
  const n = new Set(sectorsIn(text)).size;
  return n === 1 ? text.replace(/(?:\b(?:Dark )?sector )?\((-?\d+,-?\d+)\)/g, "the lit sector") : text;
}

/** A rule id in the player's words ("V2_BAY4" -> "Bay 4"); others as they are. */
export function sourceName(id: string, data?: GameData): string {
  const mod = /^Module (\d+)$/.exec(id);
  if (mod) return data?.modules.byId.get(Number(mod[1]))?.name ?? id;
  const bay = /^V\d_BAY(\d)$/.exec(id);
  if (bay) return `Bay ${bay[1]}`;
  const order = /^C\d_ORDER_(\d)$/.exec(id);
  return order ? `Order ${order[1]}` : id;
}

/** A question's prompt as a title and a source line ("Overhaul: put one..." -> "Put one...", "Overhaul · rule 8.8"). */
export function askText(prompt: string, rule: string): { title: string; from: string } {
  const m = /^([^:]{2,30}): (.+)$/.exec(prompt);
  const head = m && !/ (is|are|do|does) /.test(m[1]!) ? m[1]! : undefined;
  const body = head ? m![2]! : prompt;
  // "Signal Jammer: choose one." says nothing without its name.
  if (head && /^choose one\.?$/i.test(body)) return { title: `${head}: choose one`, from: /^\d/.test(rule) ? `rule ${rule}` : sourceName(rule) };
  const title = body.charAt(0).toUpperCase() + body.slice(1);
  const r = /^\d/.test(rule) ? `rule ${rule}` : sourceName(rule);
  return { title, from: head && head !== rule ? `${head} · ${r}` : r };
}

/** What a question does to the unit chosen, in a few words, from its prompt. */
export function verbOf(prompt: string): { label: string; tone: PickTone } {
  const p = prompt.replace(/^[^:]*: /, "");
  const fuse = /^(Tick|Mortar|Feedback) on /.exec(p);
  if (fuse) return { label: fuse[1]!, tone: "damage" };
  const dmg = /(\d+|X) damage/i.exec(p);
  if (/remove (1 )?damage|repair/i.test(p)) return { label: "Repair", tone: "boost" };
  if (dmg) return { label: `${dmg[1]} damage`, tone: "damage" };
  if (/\bdestroy/i.test(p)) return { label: "Destroy", tone: "damage" };
  if (/\bdiscard/i.test(p)) return { label: "Discard", tone: "damage" };
  if (/Attack/.test(p)) return { label: "Attack", tone: "damage" };
  if (/Bio-shield/i.test(p)) return { label: "Bio-shield", tone: "boost" };
  if (/\bboost|Shield token/i.test(p)) return { label: "Boost", tone: "boost" };
  if (/remove the Barrier/i.test(p)) return { label: "Remove Barrier", tone: "plain" };
  if (/remove the Alert/i.test(p)) return { label: "Remove Alert", tone: "plain" };
  if (/\bswap/i.test(p)) return { label: "Swap", tone: "plain" };
  if (/teleport/i.test(p)) return { label: "Teleport", tone: "plain" };
  if (/\bmove\b/i.test(p)) return { label: "Move", tone: "plain" };
  if (/\bTick\b/.test(p)) return { label: "Tick", tone: "damage" };
  // Before "bottom": "look at the bottom tile of which sector" puts nothing there.
  if (/\blook at\b/i.test(p)) return { label: "Look", tone: "plain" };
  if (/bottom/i.test(p)) return { label: "To the bottom", tone: "plain" };
  if (/Alert do you resolve/i.test(p)) return { label: "Resolve", tone: "plain" };
  if (/Fuse token goes off/i.test(p)) return { label: "Goes off", tone: "damage" };
  // Sectors (designer 2026-11-10: sector questions are answered on bubbles too).
  if (/\bReveal\b/.test(p)) return { label: "Reveal", tone: "plain" };
  if (/\bJump\b/i.test(p)) return { label: "Jump here", tone: "plain" };
  if (/\btake (the top tile|tiles)\b/i.test(p)) return { label: "Take", tone: "plain" };
  if (/\b(put|place) them\b/i.test(p) || /^place \S+ on which/i.test(p)) return { label: "Put here", tone: "plain" };
  if (/make which .*ready/i.test(p)) return { label: "Make ready", tone: "boost" };
  return { label: "Choose", tone: "plain" };
}

/** The source of a question, for the small line ("P_15", "Heat Wave"); none for core steps. */
export function sourceOf(prompt: string, rule: string): string | undefined {
  const head = /^([^:]{2,28}): /.exec(prompt)?.[1];
  if (head && !/ (is|are|do|does) /.test(head)) return head;
  return /^[A-Z][A-Z0-9]*_[A-Z0-9_]+$/.test(rule) ? rule : undefined;
}
