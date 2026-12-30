/**
 * The Soundbooth's changes (designer 2026-12-29; docs/next-sessions.md item 14): what the designer tries out
 * on this device before it is made permanent. Kept in this browser (localStorage `aphelion5.soundbooth`) and
 * obeyed by the game at once: sound.ts asks `chosen` for every gameplay effect, music.ts asks `isOn` and
 * `loudness` for its pieces and the ambience. The intros' and outros' own sounds never ask (their mixes are
 * approved), also where a celebration uses the same file.
 *
 * A sound is named as its file: "sfx-rail" (all its versions), "sfx-rail-2" (one version), "music-wave-drift".
 */

export interface SoundChoices {
  /** Louder or quieter than made, dB, by sound (an effect) or by file (a piece of music, a background). */
  db: Record<string, number>;
  /** Files switched off. */
  off: string[];
  /** Another effect in an effect's place: "sfx-rail" -> "sfx-missile". */
  swap: Record<string, string>;
  /** The designer's words, by sound. */
  note: Record<string, string>;
}

const KEY = "aphelion5.soundbooth";
export const DB_MIN = -20;
export const DB_MAX = 12;
const none = (): SoundChoices => ({ db: {}, off: [], swap: {}, note: {} });

/** Reads stored choices, leaving out anything that is not one. */
export function readChoices(text: string | null): SoundChoices {
  const out = none();
  let v: Partial<SoundChoices> | null;
  try {
    v = JSON.parse(text ?? "null") as Partial<SoundChoices> | null;
  } catch {
    return out;
  }
  if (!v || typeof v !== "object") return out;
  for (const [k, x] of Object.entries(v.db ?? {})) if (typeof x === "number" && Number.isFinite(x) && x !== 0) out.db[k] = Math.max(DB_MIN, Math.min(DB_MAX, Math.round(x)));
  if (Array.isArray(v.off)) out.off = [...new Set(v.off.filter((x): x is string => typeof x === "string"))];
  for (const [k, x] of Object.entries(v.swap ?? {})) if (typeof x === "string" && x !== k) out.swap[k] = x;
  for (const [k, x] of Object.entries(v.note ?? {})) if (typeof x === "string" && x.trim()) out.note[k] = x.slice(0, 500);
  return out;
}

function load(): SoundChoices {
  try {
    return readChoices(localStorage.getItem(KEY));
  } catch {
    return none();
  }
}

let now: SoundChoices = load();
const subs = new Set<() => void>();
export function soundChoices(): SoundChoices {
  return now;
}
export function onSoundChoices(f: () => void): () => void {
  subs.add(f);
  return () => subs.delete(f);
}
function set(next: SoundChoices): void {
  now = next;
  try {
    if (choicesEmpty(next)) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* kept for this visit only */
  }
  for (const f of subs) f();
}
const without = <T>(o: Record<string, T>, k: string): Record<string, T> => Object.fromEntries(Object.entries(o).filter(([x]) => x !== k));

export function choicesEmpty(c: SoundChoices): boolean {
  return !c.off.length && ![c.db, c.swap, c.note].some((o) => Object.keys(o).length);
}
export function setLoudness(id: string, db: number): void {
  const x = Math.max(DB_MIN, Math.min(DB_MAX, Math.round(db)));
  set({ ...now, db: x ? { ...now.db, [id]: x } : without(now.db, id) });
}
export function setOn(file: string, on: boolean): void {
  set({ ...now, off: on ? now.off.filter((x) => x !== file) : [...new Set([...now.off, file])] });
}
export function setSwap(id: string, to: string | undefined): void {
  set({ ...now, swap: to && to !== id ? { ...now.swap, [id]: to } : without(now.swap, id) });
}
export function setNote(id: string, text: string): void {
  set({ ...now, note: text.trim() ? { ...now.note, [id]: text.slice(0, 500) } : without(now.note, id) });
}
/** Back to the game as it is: everything, or one sound and its files. */
export function resetChoices(ids?: readonly string[]): void {
  if (!ids) return set(none());
  const keep = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([k]) => !ids.includes(k)));
  set({ db: keep(now.db), off: now.off.filter((x) => !ids.includes(x)), swap: keep(now.swap), note: keep(now.note) });
}

export const isOn = (file: string): boolean => !now.off.includes(file);
/** The factor on a sound's volume (1 = as made). */
export const loudness = (id: string): number => 10 ** ((now.db[id] ?? 0) / 20);

/** How loud an effect is by itself (the films' mixes make some of them quieter): filmSound.ts says. */
let ownLevel: (sound: string) => number = () => 1;
export function setOwnLevels(f: (sound: string) => number): void {
  ownLevel = f;
}

/**
 * What an effect plays now: which files, and the factor on the volume it was asked for. An effect put in
 * another's place comes with its own level and its own versions; the loudness is that of the place.
 */
export function chosen(id: string, sounds: Record<string, string[]>): { id: string; files: string[]; volume: number } {
  const to = now.swap[id];
  const use = to && sounds[to] ? to : id;
  const own = use === id ? 1 : ownLevel(use.replace(/^sfx-/, "")) / ownLevel(id.replace(/^sfx-/, ""));
  return { id: use, files: (sounds[use] ?? []).filter(isOn), volume: loudness(id) * own };
}

/** Which version a file is: "sfx-rail" 1, "sfx-rail-2" 2. */
export const versionOf = (file: string): number => Number(/-(\d+)$/.exec(file)?.[1] ?? 1);

/** What the text to copy needs to know of a card. */
export interface CopyCard {
  id: string;
  title: string;
  files: readonly { file: string; name: string }[];
  /** Its files are pieces with names of their own (music, backgrounds), not versions of one sound. */
  pieces?: boolean | undefined;
}
const louder = (db: number) => `${Math.abs(db)} dB ${db > 0 ? "louder" : "quieter"}`;

/** Whether anything on a card is changed. */
export function cardChanged(card: CopyCard, c: SoundChoices = now): boolean {
  const ids = [card.id, ...card.files.map((f) => f.file)];
  return ids.some((x) => c.db[x] || c.swap[x] || c.note[x] || c.off.includes(x));
}

/** "Copy my changes": one line per sound, the file's name first, so Claude can make them permanent. */
export function choicesText(cards: readonly CopyCard[], c: SoundChoices = now): string {
  const lines: string[] = [];
  for (const card of cards.filter((x) => cardChanged(x, c))) {
    const said: string[] = [];
    if (card.pieces) {
      for (const f of card.files) {
        const own = [c.off.includes(f.file) ? "remove" : "", c.db[f.file] ? louder(c.db[f.file]!) : ""].filter(Boolean);
        if (own.length) said.push(`${f.file} "${f.name}" ${own.join(", ")}`);
      }
    } else {
      const off = card.files.filter((f) => c.off.includes(f.file)).map((f) => versionOf(f.file));
      if (off.length) said.push(off.length === card.files.length ? "remove all versions (silent)" : `remove ${off.join(", ")}`);
      if (c.swap[card.id]) said.push(`play ${c.swap[card.id]!.replace(/^sfx-/, "")} instead`);
      if (c.db[card.id]) said.push(louder(c.db[card.id]!));
    }
    if (c.note[card.id]) said.push(`note: ${c.note[card.id]!.replace(/\s+/g, " ").trim()}`);
    lines.push(`${card.id.replace(/^sfx-/, "")} (${card.title}): ${said.join("; ")}`);
  }
  return lines.length ? `Aphelion 5, Soundbooth changes\n${lines.join("\n")}` : "";
}
