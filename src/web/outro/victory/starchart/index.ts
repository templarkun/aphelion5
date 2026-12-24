/** Star Chart: its two films, and which one plays (outro/hd/choose.ts). */

import { chooseFilm, type FilmProps } from "../../hd/choose.js";
import type { LossScene } from "../../loss/kit.js";
import { createStarChartScene as createFirst } from "./first.js";
import { createStarChartHd } from "./hd.js";

export const createStarChartScene = (p: FilmProps): LossScene => chooseFilm(p, createStarChartHd, createFirst);
