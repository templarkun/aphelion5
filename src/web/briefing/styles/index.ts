/**
 * The look of the opening and the menu screens. There is one: "intro2", the capital ship (designer
 * 2026-12-24: "Intro2 is the only one"; the choice in System options is gone). "intro1", the first
 * look (2026-11-14), stays only as a film in the Animations gallery.
 *
 * A style is a folder beside these with an index.ts (a BriefStyle: intro film, background, sparks)
 * and a style.css (its colours as the --bf-* variables under :root[data-bf-style="<id>"]). The id is
 * written on <html data-bf-style>, which is what the style sheets hang on.
 */

import { writePref } from "../prefs.js";
import { intro1 } from "./intro1/index.js";
import { intro2 } from "./intro2/index.js";
import type { BriefStyle } from "./types.js";

export type { AmbientEnv, AmbientPainter, BriefStyle, IntroFilm, IntroScene, ParticleShape } from "./types.js";

/** Every style with an intro film: the gallery plays them all. */
export const STYLES: BriefStyle[] = [intro1, intro2];

if (typeof document !== "undefined") {
  document.documentElement.dataset.bfStyle = intro2.id;
  writePref("aphelion5.style", null); // a choice kept from before 2026-12-24
}

/** The game's style. */
export function briefStyle(): BriefStyle {
  return intro2;
}
