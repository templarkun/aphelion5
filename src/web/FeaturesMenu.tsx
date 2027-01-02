/**
 * Features of the Field in the Menu (designer 2026-11-20 as "Trial looks (temporary)"; 2026-11-22 renamed
 * "Features", a permanent part of the game: later each is hidden and unlocked by an achievement).
 * The short list for switching during a game; the Command Deck's Features page shows them with
 * previews (`briefing/FeaturesPage.tsx`). See features.ts.
 */

import { useEffect, useState } from "react";
import { FEATURE_ROWS, onFeatures, setFeatures, features, type Features } from "./features.js";

const MENU_TITLE: Partial<Record<keyof Features, string>> = {
  fonts: "Fonts of the whole game",
  depth: "Stack depth (how many tiles are in a sector)",
  tilt: "Board tilt (the whole board leans back)",
  readyUnit: "Ready to tap: units (animation)",
  readySector: "Ready to tap: Dark and Cleared sectors (animation)",
  darkLook: "Dark sectors: picture",
  barrier: "Barrier on a unit",
  names: "Unit names on the tiles",
  overload: "Overload: the Field's edge (animation)",
  ground: "Field background: the ground round the sectors (to choose)",
  next: "A sector's next tile, once you have looked at it",
  gyroEnergy: "Energy Gyros: the energy you gain by destroying one",
  endButton: "Overload End: the button and its damage animation",
  unitInfo: "Unit info on PC (touch: always a long tap)",
  turnUnit: "Turning a unit you just revealed",
  choiceLook: "Choosing a unit or sector: symbols or buttons",
  stackOrder: "Putting units back (Bay 3, Gravity Well): which one first",
  unitArt: "Unit art, test batch (M_01, M_02, M_04, S_08, S_12, Alpha, B_03)",
  tokenPlace: "Where Strength, Shields and Damage sit on a unit",
  levelLook: "Unit level badge: look",
  arrowLook: "Attack arrows: look",
  tokenSet: "Strength, Shields and Damage: icon family",
  boostLook: "Mixed set: Strength",
  shieldLook: "Mixed set: Shields",
  damageLook: "Mixed set: Damage",
  alertLook: "Alert: look",
};

export function FeaturesMenu() {
  const [t, setT] = useState(features());
  useEffect(() => onFeatures(() => setT(features())), []);
  return (
    <details className="motion-set features-menu" onClick={(e) => e.stopPropagation()}>
      <summary>Features</summary>
      {FEATURE_ROWS.filter((r) => !r.unlock).map((r) => {
        const title = MENU_TITLE[r.key] ?? r.title;
        return (
          <div key={r.key} style={{ display: "contents" }}>
            <span className="ms-title">{title}</span>
            <div className="ms-row" role="group" aria-label={title}>
              {r.list.map((x) => (
                <button key={x.id} aria-pressed={t[r.key] === x.id} data-feature={`${r.key}:${x.id}`} title={x.note} onClick={() => setFeatures({ [r.key]: x.id } as Partial<Features>)}>
                  {x.label}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <span className="ms-title">With previews: Command Deck › Features</span>
    </details>
  );
}
