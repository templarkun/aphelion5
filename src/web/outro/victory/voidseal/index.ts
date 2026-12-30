/** Void Seal: its two films, and which one plays (outro/hd/choose.ts). */

import { chooseFilm, type FilmProps } from "../../hd/choose.js";
import type { LossScene } from "../../loss/kit.js";
import { createVoidSealScene as createFirst } from "./first.js";
import { createVoidSealHd } from "./hd.js";

export const createVoidSealScene = (p: FilmProps): LossScene => chooseFilm(p, createVoidSealHd, createFirst);
