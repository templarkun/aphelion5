/** Surface Terraform: its two films, and which one plays (outro/hd/choose.ts). */

import { chooseFilm } from "../hd/choose.js";
import type { LossScene } from "../loss/kit.js";
import type { CompanyTheme } from "../types.js";
import { createSurfaceHd } from "./hd.js";
import { firstRiverTime } from "./river.js";
import { createSurfaceScene } from "./scene.js";

export interface SurfaceProps {
  theme: CompanyTheme;
  vesselId: string;
  /** Every pylon 2.0 dropped: three stand here, the rest far off. */
  pylons: number;
  /** One still picture: the valley may take the time it needs. */
  still: boolean;
  /** Told where the horizon is in the picture (the recon feed's mark), with every picture. */
  onHorizon(y: number): void;
}
/** Time a frame of the first film may spend painting its valley, ms. */
const PREPARE_BUDGET = 3;

/** The film as first made (2026-11-19, new look 2026-11-21). */
export function createSurfaceFirst({ theme, vesselId, pylons, still, onHorizon }: SurfaceProps): LossScene {
  const scene = createSurfaceScene({ theme, vesselId, pylons });
  return {
    draw(g, w, h, t, free, quality) {
      scene.prepare(still ? Infinity : PREPARE_BUDGET);
      scene.draw(g, w, h, t, free, quality);
      onHorizon(scene.horizon());
    },
  };
}
/** The first film, led through the longer film's moments (it takes over where the longer one cannot be drawn). */
const firstLed = (p: SurfaceProps): LossScene => {
  const first = createSurfaceFirst(p);
  return { ...first, draw: (g, w, h, t, free, quality) => first.draw(g, w, h, firstRiverTime(t), free, quality) };
};
export const createSurfaceFilm = (p: SurfaceProps): LossScene => chooseFilm(p, createSurfaceHd, firstLed);
