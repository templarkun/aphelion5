/** Orbital Claim: its two films, and which one plays (outro/hd/choose.ts). */

import { chooseFilm } from "../hd/choose.js";
import type { LossScene } from "../loss/kit.js";
import type { CompanyTheme } from "../types.js";
import { createOrbitalHd } from "./hd.js";
import { createOrbitalScene } from "./scene.js";

export interface OrbitalProps {
  theme: CompanyTheme;
  vesselId: string;
  /** One still picture: the ground may take the time it needs. */
  still: boolean;
}
/** Time a frame of the first film may spend making its ground picture, ms. */
const PREPARE_BUDGET = 4;

/** The film as first made (2026-11-19). */
export function createOrbitalFirst({ theme, vesselId, still }: OrbitalProps): LossScene {
  const scene = createOrbitalScene({ theme, vesselId });
  return {
    draw(g, w, h, t, free, quality) {
      scene.prepare(still ? Infinity : PREPARE_BUDGET);
      scene.draw(g, w, h, t, free, quality);
    },
  };
}
export const createOrbitalFilm = (p: OrbitalProps): LossScene => chooseFilm(p, createOrbitalHd, createOrbitalFirst);
