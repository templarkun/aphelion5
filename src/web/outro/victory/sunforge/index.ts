/** Sunforge: its two films, and which one plays (outro/hd/choose.ts). */

import { chooseFilm, type FilmProps } from "../../hd/choose.js";
import type { LossScene } from "../../loss/kit.js";
import { createSunforgeScene as createFirst } from "./first.js";
import { createSunforgeHd } from "./hd.js";

export const createSunforgeScene = (p: FilmProps): LossScene => chooseFilm(p, createSunforgeHd, createFirst);
