/**
 * Void Seal: which of its two films plays. The high-detail one (hd.ts, designer 2026-12-24) where the
 * graphics card can draw it; otherwise, or if it fails, is too slow or takes too long to get ready, the
 * first one (first.ts), which every browser can draw. Both have the same length and moments.
 */

import { readPref } from "../../../briefing/prefs.js";
import { SOFT } from "../../hd/kit.js";
import type { LossScene } from "../../loss/kit.js";
import type { CampaignStats, CompanyTheme } from "../../types.js";
import { createVoidSealScene as createFirst } from "./first.js";
import { createVoidSealHd } from "./hd.js";

/** How long the film may take to get ready, in ms. */
const PATIENCE = 5000;

export function createVoidSealScene(p: { theme: CompanyTheme; stats: CampaignStats }): LossScene {
  const soft = readPref(SOFT) === "1";
  let hd: ReturnType<typeof createVoidSealHd>;
  let first: LossScene | undefined;
  let since = 0;
  const fallBack = (why: unknown): void => {
    console.warn("The high-detail outro cannot be drawn here; the first version plays instead.", why);
    hd?.dispose();
    hd = undefined;
    first = createFirst(p);
  };
  const ready = (wait: boolean): boolean => {
    if (first) return true;
    try {
      hd ??= createVoidSealHd({ ...p, soft });
      if (!hd) fallBack("no fast graphics");
      else return hd.warm(wait);
    } catch (e) {
      fallBack(e);
    }
    return true;
  };
  return {
    warm() {
      since ||= performance.now();
      if (ready(false)) return true;
      if (soft || performance.now() - since < PATIENCE) return false;
      fallBack("it took too long to get ready");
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
    dispose() {
      hd?.dispose();
      hd = undefined;
      since = 0;
    },
  };
}
