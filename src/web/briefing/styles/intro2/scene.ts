/**
 * Style "intro2": which of its two films plays. The high-detail one (hd/scene.ts, designer
 * 2026-12-24) where the graphics card can draw it; otherwise, or if it fails or takes too long to
 * get ready (film/patience.ts), and on a device found far too slow (film/films.ts), the first one (first.ts), which every browser can draw. Both have the same length and
 * the same moments, so nothing else changes.
 */

import { filmNow } from "../../../film/FilmFps.js";
import { wantsHighDetail } from "../../../film/films.js";
import { createPatience } from "../../../film/patience.js";
import { readPref } from "../../prefs.js";
import type { IntroScene } from "../types.js";
import { createScene as createFirst } from "./first.js";
import { createHdScene, type HdScene } from "./hd/scene.js";

/** "1": draw the high-detail film without a graphics card too (slow; for the gallery's pictures and the browser check). */
const SOFT = "aphelion5.softgl";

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
  const patience = createPatience();
  return {
    warm(w, h, mode, early) {
      if (!hd) return true;
      let ready = true;
      try {
        ready = hd.warm(w, h, mode);
        if (!ready && patience.over(early) && !soft) throw new Error("it took too long to get ready");
      } catch (e) {
        fallBack(e);
        ready = true;
      }
      if (ready) patience.done();
      return ready;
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
      patience.done();
      hd?.dispose();
      filmNow.note = "";
    },
  };
}
