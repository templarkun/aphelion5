/**
 * Illustrations on the Bay and Order buttons (designer 2027-01-02): drawn by ChatGPT on the designer's
 * PC (`art/buttons/prompts.md`), one per Bay (`V1_BAY1.webp` ...), one per kind of Order. Shown in the PC
 * view (layout A, where the card's words stand beside the button); tablets, phones and anything without
 * a picture show the pictogram (Pictogram.tsx).
 * Screen only, no rule.
 */

const files = import.meta.glob("../../art/buttons/*.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>;
const URLS = new Map(Object.entries(files).map(([path, url]) => [/([^/]+)\.webp$/.exec(path)![1]!, url]));

/** Mission Orders have no picture by id: it is found from the words on the card. */
const BY_WORDS: [RegExp, string][] = [
  [/^Deal \d+ damage to one Gyro or one Sleeper/i, "C1_ORDER_1"],
  [/^Swap a Mecha/i, "C1_ORDER_2"],
  [/^Look at/i, "C1_ORDER_3"],
  [/^Place a Tick/i, "ORDER_TICK_GAMMA"],
  [/horizontal row/i, "ORDER_ROW"],
  [/^Deal \d+ damage to all Gyros/i, "ORDER_ALL_GYROS"],
  [/^Deal \d+ damage to all/i, "ORDER_ALL_UNITS"],
  [/^Destroy/i, "ORDER_DESTROY_BOT"],
  [/^Swap/i, "ORDER_SWAP_TWO"],
  [/Anomaly/i, "ORDER_ANOMALY"],
];

export const bayArtName = (company: string, bay: number): string => `${company}_BAY${bay}`;

export function orderArtName(text: string): string | undefined {
  const t = text.replace(/^\[Overload\]\s*/, "");
  return BY_WORDS.find(([re]) => re.test(t))?.[1];
}

export const buttonArt = (name: string | undefined): string | undefined => (name === undefined ? undefined : URLS.get(name));
