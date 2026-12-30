/**
 * The Flagship each Company shows before a mission (designer 2026-12-25: "show short animation with
 * flagship every mission"). A Company gets its own ship by one line here: something that puts its hull
 * into the film as one piece, bow along +x, about 19 units long before `k`. A Company without an entry
 * shows the Capital Ship, which is V1's (designer 2026-12-24, "Company ships"). Looks only.
 */

import type { FilmSet, V3 } from "../../celebrate/hd/film.js";
import { putShip } from "../../celebrate/hd/winC.js";

export interface FlagshipModel {
  name: string;
  /** Adds the hull to the film, `k` its size; its number, and where its drives burn. */
  put: (set: Pick<FilmSet, "b">, k: number) => { id: number; nozzles: { p: V3; r: number }[] };
  /** Before `k`: where the plates of the Field leave her, where her drives end. */
  hatch: V3;
  stern: V3;
}

const CAPITAL: FlagshipModel = { name: "Capital Ship", put: putShip, hatch: [0.4, -0.5, 0], stern: [-9, 0, 0] };

export const FLAGSHIPS: Readonly<Record<string, FlagshipModel>> = { V1: CAPITAL };
export const flagshipOf = (company: string): FlagshipModel => FLAGSHIPS[company] ?? CAPITAL;
