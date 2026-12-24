/**
 * Which film of an outro plays: the high-detail one where the graphics card can draw it; otherwise, or if
 * it fails, is too slow or takes too long to get ready, the first one, which every browser can draw. Both
 * have the same length and moments, so nothing else changes.
 */

import { filmNow } from "../../film/FilmFps.js";
import { wantsHighDetail } from "../../film/films.js";
import { createPatience } from "../../film/patience.js";
import { readPref } from "../../briefing/prefs.js";
import type { LossScene } from "../loss/kit.js";
import type { CampaignStats, CompanyTheme } from "../types.js";
import { SOFT } from "./kit.js";

export interface FilmProps {
  theme: CompanyTheme;
  stats: CampaignStats;
}
export type HdFilm = Omit<LossScene, "warm"> & { warm(wait: boolean): boolean; dispose(): void };

export function chooseFilm<P>(p: P, createHd: (p: P & { soft: boolean }) => HdFilm | undefined, createFirst: (p: P) => LossScene): LossScene {
  const soft = readPref(SOFT) === "1";
  let hd: HdFilm | undefined;
  let first: LossScene | undefined;
  let patience = createPatience();
  const fallBack = (why: unknown): void => {
    filmNow.note = "";
    console.warn("The high-detail outro cannot be drawn here; the first version plays instead.", why);
    hd?.dispose();
    hd = undefined;
    first = createFirst(p);
  };
  const ready = (wait: boolean): boolean => {
    if (first) return true;
    try {
      if (!hd && !soft && !wantsHighDetail()) {
        // Chosen in System options, or found out: this device plays the lighter films.
        first = createFirst(p);
        return true;
      }
      hd ??= createHd({ ...p, soft });
      if (!hd) fallBack("no fast graphics");
      else return hd.warm(wait);
    } catch (e) {
      fallBack(e);
    }
    return true;
  };
  return {
    warm() {
      if (!ready(false)) {
        if (!patience.over() || soft) return false;
        fallBack("it took too long to get ready");
      }
      patience.done();
      return true;
    },
    draw(g, w, h, t, free, quality) {
      ready(true);
      if (hd) {
        try {
          return hd.draw(g, w, h, t, free, quality);
        } catch (e) {
          fallBack(e);
        }
      }
      first!.draw(g, w, h, t, free, quality);
    },
    sharp: () => !!hd,
    dispose() {
      hd?.dispose();
      hd = undefined;
      filmNow.note = "";
      patience.done();
      patience = createPatience();
    },
  };
}
