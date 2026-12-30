/** The high-detail kills by id (kills.ts plays them, with the first versions behind them). */

import { SALVAGE_A } from "./salvageA.js";
import { SALVAGE_B } from "./salvageB.js";
import { ALPHA } from "./alpha.js";
import { BETA } from "./beta.js";
import { GAMMA } from "./gamma.js";
import type { Film } from "./film.js";

export const KILL_FILMS: Record<string, Film> = Object.fromEntries([...ALPHA, ...BETA, ...GAMMA, ...SALVAGE_A, ...SALVAGE_B].map((f) => [f.id, f]));
