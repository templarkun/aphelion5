/** Withdrawal: its two films, and which one plays (outro/hd/choose.ts). */

import { chooseFilm } from "../../hd/choose.js";
import type { CompanyTheme } from "../../types.js";
import type { LossScene } from "../kit.js";
import { createWithdrawalScene as createFirst } from "./first.js";
import { createWithdrawalHd } from "./hd.js";

export const createWithdrawalScene = (p: { theme: CompanyTheme }): LossScene => chooseFilm(p, createWithdrawalHd, createFirst);
