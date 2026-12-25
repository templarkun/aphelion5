/** The high-detail kills by id (kills.ts plays them, with the first versions behind them). */

import { ALPHA } from "./alpha.js";
import { BETA } from "./beta.js";
import { GAMMA } from "./gamma.js";
import type { Film } from "./film.js";

export const KILL_FILMS: Record<string, Film> = Object.fromEntries([...ALPHA, ...BETA, ...GAMMA].map((f) => [f.id, f]));
