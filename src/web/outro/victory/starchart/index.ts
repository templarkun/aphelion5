/** Star Chart: its two films, and which one plays (outro/hd/choose.ts). */

import { chooseFilm, type FilmProps } from "../../hd/choose.js";
import type { LossScene } from "../../loss/kit.js";
import { createStarChartScene as createFirst } from "./first.js";
import { createStarChartHd } from "./hd.js";
import { firstLeapTime } from "./leap.js";

/** The first film, led through the longer film's moments (it takes over where the longer one cannot be drawn). */
const firstLed = (p: FilmProps): LossScene => {
  const first = createFirst(p);
  return { ...first, draw: (g, w, h, t, free, quality) => first.draw(g, w, h, firstLeapTime(t), free, quality) };
};
export const createStarChartScene = (p: FilmProps): LossScene => chooseFilm(p, createStarChartHd, firstLed);
