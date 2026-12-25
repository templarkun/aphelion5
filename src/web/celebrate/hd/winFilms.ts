/** The high-detail wins by id (pieces.ts WIN_PIECES). */

import type { WinFilm } from "./win.js";
import { WIN_A } from "./winA.js";
import { WIN_B } from "./winB.js";
import { WIN_C } from "./winC.js";

export const WIN_FILMS: Record<string, WinFilm> = Object.fromEntries([...WIN_A, ...WIN_B, ...WIN_C].map((f) => [f.id, f]));
