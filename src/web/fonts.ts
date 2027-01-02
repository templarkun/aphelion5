/**
 * The game's fonts (designer 2027-01-02; Feature `fonts`, screen only). Each choice is a pair: one for titles, buttons,
 * labels and numbers, one for rules and longer text. The page takes them from two CSS variables (fonts.css); words
 * drawn on the Field and in the films ask `titleFont()`. A font is switched to only once it is unpacked: PixiJS keeps
 * the measures of a word, so one measured in a stand-in font would stay wrong.
 */
import { features, onFeatures, redrawFeatures, type FontPick } from "./features.js";

const DEVICE = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Title font and text font of each choice, by their names in fonts.css; undefined: the device's own. */
export const FONT_PAIRS: Record<FontPick, { title: string; text: string } | undefined> = {
  tektur: { title: "A5 Tektur", text: "A5 Saira" },
  oxanium: { title: "A5 Oxanium", text: "A5 Exo 2" },
  chakra: { title: "A5 Chakra Petch", text: "A5 Exo 2" },
  exo: { title: "A5 Exo 2", text: "A5 Exo 2" },
  orbitron: { title: "A5 Orbitron", text: "A5 Exo 2" },
  rajdhani: { title: "A5 Rajdhani", text: "A5 Exo 2" },
  michroma: { title: "A5 Michroma", text: "A5 Exo 2" },
  device: undefined,
};

const stack = (name: string | undefined) => (name ? `"${name}", ${DEVICE}` : DEVICE);
export const titleStack = (id: FontPick) => stack(FONT_PAIRS[id]?.title);
export const textStack = (id: FontPick) => stack(FONT_PAIRS[id]?.text);

/** The choice whose fonts are unpacked and in use. */
let inUse: FontPick = "device";

/** The font for words drawn on a canvas or by PixiJS. */
export const titleFont = () => titleStack(inUse);

async function use(id: FontPick): Promise<void> {
  const pair = FONT_PAIRS[id];
  // A font that cannot be read leaves the device's own in its place (the stacks above).
  if (pair) await Promise.allSettled([400, 500, 600, 700, 800, 900].flatMap((w) => [document.fonts.load(`${w} 16px "${pair.title}"`, "AY0"), document.fonts.load(`${w} 16px "${pair.text}"`, "AY0")]));
  if (features().fonts !== id || inUse === id) return; // another was chosen meanwhile
  inUse = id;
  const root = document.documentElement;
  root.style.setProperty("--font-title", titleStack(id));
  root.style.setProperty("--font-text", textStack(id));
  root.dataset.fonts = id;
  redrawFeatures(); // the Field draws its words again
}

/** Follow the Feature from now on; the promise is done once the first choice is in use (at most 1.5 s). */
export function startFonts(): Promise<void> {
  onFeatures(() => {
    if (features().fonts !== inUse) void use(features().fonts);
  });
  return Promise.race([use(features().fonts), new Promise<void>((r) => setTimeout(r, 1500))]);
}
