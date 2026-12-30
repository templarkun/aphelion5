/** Signal Lost: its two films, and which one plays (outro/hd/choose.ts). */

import { chooseFilm } from "../../hd/choose.js";
import type { CompanyTheme } from "../../types.js";
import type { LossScene } from "../kit.js";
import { createSignalScene as createFirst } from "./first.js";
import { createSignalHd } from "./hd.js";

export const createSignalScene = (p: { theme: CompanyTheme }): LossScene => chooseFilm(p, createSignalHd, createFirst);
