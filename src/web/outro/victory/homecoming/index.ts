/** Homecoming: its two films, and which one plays (outro/hd/choose.ts). */

import { chooseFilm, type FilmProps } from "../../hd/choose.js";
import type { LossScene } from "../../loss/kit.js";
import { createHomecomingScene as createFirst } from "./first.js";
import { createHomecomingHd } from "./hd.js";

export const createHomecomingScene = (p: FilmProps): LossScene => chooseFilm(p, createHomecomingHd, createFirst);
