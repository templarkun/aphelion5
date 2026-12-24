/**
 * Style "intro2": which of its two films plays. The high-detail one (hd/scene.ts, designer
 * 2026-12-24) where the graphics card can draw it; otherwise, or if it fails or takes too long to
 * get ready, and on a device found too slow (film/films.ts), the first one (first.ts), which every browser can draw. Both have the same length and
 * the same moments, so nothing else changes.
 */

import { filmNow } from "../../../film/FilmFps.js";
import { wantsHighDetail } from "../../../film/films.js";
import { readPref } from "../../prefs.js";
import type { IntroScene } from "../types.js";
import { createScene as createFirst } from "./first.js";
import { createHdScene, type HdScene } from "./hd/scene.js";

/** "1": draw the high-detail film without a graphics card too (slow; for the gallery's pictures and the browser check). */
const SOFT = "aphelion5.softgl";
/** How long the film may take to get ready, in ms. */
const PATIENCE = 4000;

export function createScene(): IntroScene {
  const soft = readPref(SOFT) === "1";
  let hd: HdScene | undefined;
  let first: IntroScene | undefined;
  const fallBack = (why?: unknown): IntroScene => {
    if (why) console.warn("The high-detail intro cannot be drawn here; the first version plays instead.", why);
    hd?.dispose();
    hd = undefined;
    filmNow.note = "first version";
    return (first ??= createFirst());
  };
  try {
    if (soft || wantsHighDetail()) hd = createHdScene(soft);
  } catch (e) {
    fallBack(e);
  }
  let since = 0;
  return {
    warm(w, h, mode) {
      if (!hd) return true;
      since ||= performance.now();
      try {
        if (hd.warm(w, h, mode)) return true;
      } catch (e) {
        fallBack(e);
        return true;
      }
      if (!soft && performance.now() - since > PATIENCE) {
        fallBack("it took too long to get ready");
        return true;
      }
      return false;
    },
    draw(g, w, h, t, mode) {
      if (hd) {
        try {
          return hd.draw(g, w, h, t, mode);
        } catch (e) {
          fallBack(e);
        }
      }
      (first ?? fallBack()).draw(g, w, h, t, mode);
    },
    dispose() {
      hd?.dispose();
      filmNow.note = "";
    },
  };
}
