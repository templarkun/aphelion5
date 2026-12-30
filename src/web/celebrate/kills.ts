/**
 * The kill pieces by id (pieces.ts KILL_PIECES): each a Field step built from the close-up (closeup.ts).
 * FieldView.tsx plays the one picked for the mission (I19).
 */

import type { Step } from "../anim.js";
import { FIRST } from "./pieces.js";
import { KILL_FILMS } from "./hd/films.js";
import { hdKillStep } from "./hd/play.js";
import { gammaArrayStep } from "./arrayFx.js";
import { betaBreachStep } from "./breachFx.js";
import { betaBarrageStep } from "./barrageFx.js";
import { betaCryoStep } from "./cryoFx.js";
import type { KillEnv, KillTarget } from "./closeup.js";
import { gammaHorizonStep } from "./horizonFx.js";
import { alphaDownStep } from "./killFx.js";
import { alphaPurgeStep } from "./purgeFx.js";
import { alphaRailStep } from "./railFx.js";
import { alphaEraseStep } from "./eraseFx.js";
import { alphaBurnoutStep } from "./burnoutFx.js";
import { alphaTetherStep } from "./tetherFx.js";
import { gammaShatterStep } from "./shatterFx.js";
import { claimStep, surveyStep } from "./clearedFx.js";
import { cascadeStep, fusionStep } from "./nodesFx.js";
import { gridOnlineStep, sectorLockStep } from "./salvageFx.js";
import { relayStep } from "./relayFx.js";
import { pyramidStep } from "./pyramidFx.js";

export const KILL_STEPS: Record<string, (env: KillEnv, k: KillTarget) => Step> = {
  alphaDown: alphaDownStep,
  alphaPurge: alphaPurgeStep,
  alphaRail: alphaRailStep,
  alphaErase: alphaEraseStep,
  alphaBurnout: alphaBurnoutStep,
  alphaTether: alphaTetherStep,
  betaBreach: betaBreachStep,
  betaBarrage: betaBarrageStep,
  betaCryo: betaCryoStep,
  gammaHorizon: gammaHorizonStep,
  gammaArray: gammaArrayStep,
  gammaShatter: gammaShatterStep,
  salvageNodes: gridOnlineStep,
  salvageCleared: sectorLockStep,
  salvageFusion: fusionStep,
  salvageCascade: cascadeStep,
  salvageClaim: claimStep,
  salvageSurvey: surveyStep,
  salvageRelay: relayStep,
  salvagePyramid: pyramidStep,
};

/**
 * The step of a kill piece (Alpha Down if the id is unknown): the high-detail film (hd/, designer
 * 2026-12-25) with the first version behind it. `<id>-first` always plays the first version.
 */
export function killStepFor(id: string, env: KillEnv, k: KillTarget): Step {
  const first = () => (KILL_STEPS[id.replace(FIRST, "")] ?? alphaDownStep)(env, k);
  const film = KILL_FILMS[id];
  return film ? hdKillStep(env, k, film, first) : first();
}
