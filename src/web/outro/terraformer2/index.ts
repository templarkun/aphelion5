/** Terraformer 2.0: its two films, and which one plays (outro/hd/choose.ts). */

import { chooseFilm } from "../hd/choose.js";
import type { LossScene } from "../loss/kit.js";
import type { CompanyTheme } from "../types.js";
import { firstDawnTime } from "./dawn.js";
import { createTerraformerHd } from "./hd.js";
import { createTerraformer2Scene } from "./scene.js";

export interface TerraformerProps {
  theme: CompanyTheme;
  vesselId: string;
  /** One per mission won: the small tag shown beside its pylon ("M1"). */
  tags: string[];
  /** One still picture: the world may take the time it needs. */
  still: boolean;
}
/** Time a frame of the first film may spend making its world's pictures, ms. */
const PREPARE_BUDGET = 3;

/** The film as first made (2026-11-17). */
export function createTerraformerFirst({ theme, vesselId, tags, still }: TerraformerProps): LossScene {
  const scene = createTerraformer2Scene({ theme, vesselId, tags });
  return {
    draw(g, w, h, t, free) {
      scene.prepare(still ? Infinity : PREPARE_BUDGET);
      scene.draw(g, w, h, t, free);
    },
  };
}
/** The first film, led through the longer film's moments (it takes over where the longer one cannot be drawn). */
const firstLed = (p: TerraformerProps): LossScene => {
  const first = createTerraformerFirst(p);
  return { ...first, draw: (g, w, h, t, free, quality) => first.draw(g, w, h, firstDawnTime(t), free, quality) };
};
export const createTerraformerFilm = (p: TerraformerProps): LossScene => chooseFilm(p, createTerraformerHd, firstLed);
