/**
 * Features of the Field (designer 2026-11-20, then called "trial looks"; renamed "Features" 2026-11-22):
 * switches in the Menu with several versions each. They are a permanent part of the game: later each
 * is hidden and given to players one by one as they unlock achievements (not built yet). Kept in this
 * browser only; no rule, no save.
 *
 * - corners: how round the hexagons of the units and sector plates are.
 * - depth: how the number of tiles in a sector shows by sight (a few vs many, not the exact number).
 *   The notches along the bottom edge are no longer a choice: they are always drawn (designer 2026-11-21).
 * - plateTexture / plateBorder / plateHeight (designer 2026-12-25): the solid, lit plates of the 3D films on
 *   the Field, each part chosen by itself (plates.ts). All off (the default): today's flat tiles.
 * - tilt (designer 2026-12-25): the whole board leans back a little, its far rows smaller (tilt.ts).
 * - readyUnit / readySector: the animation of units, and of Dark / Cleared sectors, ready to be tapped
 *   (one row each since 2026-11-21).
 * - barrier (designer 2026-12-26): the look of a Barrier on its unit (auras.ts; tokensFx.ts has the first).
 * - counts: the "+N beneath" / "alone" and "N tiles" words on the tiles; always hidden since round 25
 *   (designer 2026-11-21), no longer in the Menu.
 * - names: the unit's name (B_03, S_12 ...) on its tile shown or hidden.
 * - overload: the Overload's look round the Field's edge (designer 2026-11-21): Original (the plasma
 *   wave drifting in and the plasma beams racing round the edge), or Inflow (the plasma wave kept, the
 *   racing beams replaced by streams of energy particles flowing in from the edge).
 * - ground (designer 2027-01-02, samples to choose from): the planet's ground round the sectors (ground.ts). Default None.
 * - next: where a sector's very next tile shows once the player has looked at it (designer
 *   2026-11-21, round 24): the tile under a unit, or a Dark sector's top tile. Corner (its glyph badge in
 *   the lower left corner; the default since round 25, when Original and Peek were removed), Ghost (its glyph faint and large in
 *   the tile), Chip (a small "next" chip with its glyph where the tile-count words are), Behind (round 28: its glyph
 *   badge tucked just behind the unit's own badge, like a card under a card).
 * - gyroEnergy (designer 2026-11-22, round 28): how an Energy Gyro (G_01-G_09) shows the energy you gain by
 *   destroying it (its "destroyed" line in the unit list). Drawn once with the board (nothing moves).
 * - endButton (designer 2026-11-22, round 29): the End the Overload button (endButtonGl.ts) and what follows when it
 *   is pressed: its own end (endBurst.ts) and its own Exposure (9.3 step 2: every unit alone on its sector plate
 *   takes 1 damage; battle/exposure.ts). One choice since 2027-01-02 (designer: "Combine them into one option, and
 *   pair those two"): Plasma orb + Chain, Sun + Nova, Reactor + Plate surge, Star gate + Drain, Hazard + Strike;
 *   Singularity and Forge have new ones. `exposure` was a choice of its own before (`withPair`).
 * - unitInfo (designer 2026-12-26): how the mouse opens a unit's card text (unitInfo.ts). Touch: always a long tap.
 * - arrowLook (designer 2027-01-02: "upgrade the looks"): the arrows on a unit's sides (tokenLights.ts ARROW_LIGHTS,
 *   unitMarks.ts addArrow).
 * - turnUnit (designer 2027-01-02): the turn buttons of a unit just revealed or placed: on the unit, or the
 *   turn bar (TurnUnit.tsx), on touch screens (the default, chosen the same day) or everywhere.
 * - choiceLook (designer 2027-01-02): what marks a unit or sector you can choose: a button with words, or an
 *   animated symbol of what will happen there (SectorMarks.tsx). Symbols are the default (designer, the same day).
 * - stackOrder (designer 2027-01-02, to compare): tiles in the hand put back on a sector (V1 Bay 3, Gravity Well):
 *   the bottom one picked first (default, as at the table), or the top one first (StackPicker.tsx).
 * - unitArt (designer 2026-12-26, test batch): a picture of the unit on its tile in one of three styles from the
 *   Unit art style guide: Tactical miniatures, Insignia, Painted concept art (unitArt.ts). Only the test units
 *   have pictures (M_01, M_02, M_04, S_08, S_12, O_01, B_03); the others keep today's tile. Default: None.
 *   Remade with ChatGPT the same day (the ElevenLabs batch rejected). Miniatures removed 2026-12-27 (designer:
 *   "I like the others more"); a saved "miniature" reads as None.
 * - tokenPlace, boostLook, shieldLook, damageLook, alertLook (designer 2026-12-26): Strength / Shields / Damage
 *   moved off the unit's middle into one bottom row (default; "middle" = as before), and four ChatGPT
 *   pictures to try for Strength, Shields and Damage besides today's drawing (tokenArt.ts, unitMarks.ts, alertFx.ts).
 * - tokenSet (designer 2027-01-02: "Those 3 icons should all be of one family"): Strength, Shields and Damage as one
 *   shape in three states (tokenLights.ts FAMILIES). "mixed": each by its own row (boostLook, shieldLook, damageLook),
 *   with the looks the designer did not remove that day.
 */

import type { AlertLight } from "./alertLights.js";
import type { ArrowLight, Family, LevelLight, TokenLight } from "./tokenLights.js";

export type Corner = "original" | "soft" | "round" | "pebble" | "bevel";
export type Depth = "original" | "stack" | "stackFine" | "stackHint" | "glass";
export type ReadyUnit = "heartbeat" | "arcs" | "brackets" | "thrusters" | "plasma" | "cells" | "charge" | "phase" | "mist" | "cutter" | "shutters" | "coil" | "stardust" | "liquid" | "lift";
export type ReadySector = "inner" | "converge" | "drift" | "core" | "pond" | "lattice" | "vortex" | "aurora" | "nebula" | "well" | "circuit" | "pools" | "landing" | "caustics" | "iris";
export type BarrierLook = "shield" | "light" | "original";
/** The Unit level badge. */
export type LevelLook = "original" | LevelLight;
/** The arrows on a unit's sides: where it Attacks. */
export type ArrowLook = "original" | ArrowLight;
export type AlertLook = "original" | AlertLight;
export type Ready = ReadyUnit | ReadySector;
export type Counts = "shown" | "hidden";
export type OverloadLook = "original" | "inflow" | "loops" | "tempest" | "torrent" | "breath" | "embers" | "rift" | "pulsar" | "swarm";
/** What lies round and between the sectors (ground.ts). */
export type GroundLook = "none" | "highlands" | "painted" | "dust" | "survey" | "faults";
export type NextLook = "corner" | "ghost" | "chip" | "behind";
export type GyroEnergy = "tokens" | "corner" | "ring" | "orbit" | "pips" | "honeycomb" | "chain" | "string";
export type EndButton = "sun" | "reactor" | "singularity" | "orb" | "hazard" | "forge" | "gate";

export type PlateTexture = "flat" | "worn" | "brushed" | "cells" | "glass";
export type PlateBorder = "none" | "bevel" | "steel" | "dark" | "lit";
export type PlateHeight = "flat" | "low" | "high" | "stack";
/** The picture on Dark sectors (darkArt.ts, designer 2027-01-02). */
export type DarkLook = "plain" | "nebula" | "orbits";
export type Tilt = "flat" | "slight" | "medium" | "strong";

export type UnitInfoMode = "right" | "slow" | "shift";
export type UnitArt = "none" | "insignia" | "painted" | "insignia-gpt" | "insignia-labs";
/** P_07's picture in Painted while the designer chooses between two (2027-01-02): A (Painted's own) or B. */
export type P07Pick = "a" | "b";
/** A token's look in a mixed set: an animated piece (tokenLights.ts), or a ChatGPT picture ("1", "2": Damage only, tokenArt.ts). */
export type TokenLook = "1" | "2" | TokenLight;
/** Strength, Shields and Damage together: a family, or each chosen by itself. */
export type TokenSet = Family | "mixed";
export type TokenPlace = "bottom" | "middle";

/** How a unit is turned: buttons on it, the turn bar on touch screens only, the turn bar everywhere. */
export type TurnUnitMode = "unit" | "touch" | "bar";

/** A unit or sector you can choose: a button with words, or an animated symbol. */
export type ChoiceLook = "buttons" | "symbols";

/** Tiles put back from the hand: which one you pick first. */
export type StackOrder = "bottom" | "top";

/** The game's fonts (fonts.ts): titles and numbers + longer text. */
export type FontPick = "tektur" | "oxanium" | "chakra" | "exo" | "orbitron" | "rajdhani" | "michroma" | "device";

export interface Features {
  fonts: FontPick;
  corners: Corner;
  depth: Depth;
  plateTexture: PlateTexture;
  plateBorder: PlateBorder;
  plateHeight: PlateHeight;
  tilt: Tilt;
  readyUnit: ReadyUnit;
  readySector: ReadySector;
  darkLook: DarkLook;
  barrier: BarrierLook;
  counts: Counts;
  names: Counts;
  overload: OverloadLook;
  ground: GroundLook;
  next: NextLook;
  gyroEnergy: GyroEnergy;
  endButton: EndButton;
  unitInfo: UnitInfoMode;
  turnUnit: TurnUnitMode;
  choiceLook: ChoiceLook;
  stackOrder: StackOrder;
  unitArt: UnitArt;
  p07: P07Pick;
  levelLook: LevelLook;
  arrowLook: ArrowLook;
  tokenPlace: TokenPlace;
  tokenSet: TokenSet;
  shieldLook: TokenLook;
  boostLook: TokenLook;
  damageLook: TokenLook;
  alertLook: AlertLook;
}

export const CORNERS: { id: Corner; label: string; note: string }[] = [
  { id: "original", label: "Original", note: "sharp points" },
  { id: "soft", label: "Soft", note: "corners just rounded" },
  { id: "round", label: "Rounded", note: "clearly rounded" },
  { id: "pebble", label: "Pebble", note: "very round" },
  { id: "bevel", label: "Bevelled", note: "corners cut flat" },
];

export const PLATE_TEXTURES: { id: PlateTexture; label: string; note: string }[] = [
  { id: "flat", label: "Flat colour", note: "as it was" },
  { id: "worn", label: "Worn", note: "painted metal, a little stained and scuffed (as in the 3D films)" },
  { id: "brushed", label: "Brushed", note: "brushed metal, fine lines across the plate" },
  { id: "cells", label: "Cells", note: "small hexagonal panels let into the plate" },
  { id: "glass", label: "Glass", note: "polished glass with a soft reflection" },
];

export const PLATE_BORDERS: { id: PlateBorder; label: string; note: string }[] = [
  { id: "none", label: "None", note: "the colour runs to the edge, as it was" },
  { id: "bevel", label: "Bevel", note: "no frame, only a cut edge that catches the light" },
  { id: "steel", label: "Steel", note: "a light metal frame with a groove" },
  { id: "dark", label: "Gunmetal", note: "a dark metal frame with a groove (as in the 3D films); the tile-count dots become white" },
  { id: "lit", label: "Lit", note: "a dark frame with a line of light in the plate's colour; the tile-count dots become white" },
];

export const PLATE_HEIGHTS: { id: PlateHeight; label: string; note: string }[] = [
  { id: "flat", label: "Flat", note: "no side to be seen, as it was" },
  { id: "low", label: "Low", note: "a thin plate" },
  { id: "high", label: "High", note: "a thick plate" },
  { id: "stack", label: "By stack", note: "the more tiles in the sector, the thicker, with a lit seam per tile" },
];

export const TILTS: { id: Tilt; label: string; note: string; deg: number }[] = [
  { id: "flat", label: "Flat", note: "seen straight from above, as it was", deg: 0 },
  { id: "slight", label: "Slight", note: "leans back 12 degrees", deg: 12 },
  { id: "medium", label: "Medium", note: "leans back 22 degrees", deg: 22 },
  { id: "strong", label: "Strong", note: "leans back 32 degrees", deg: 32 },
];
/** The chosen tilt in radians. */
export const tiltOf = (t: Tilt): number => ((TILTS.find((x) => x.id === t)?.deg ?? 0) * Math.PI) / 180;

export const DEPTHS: { id: Depth; label: string; note: string }[] = [
  { id: "original", label: "Original", note: "flat (the notches only)" },
  { id: "stack", label: "Stack", note: "thin tile edges under it, one per tile" },
  { id: "stackFine", label: "Stack, fine", note: "the same, closer together and softer" },
  { id: "stackHint", label: "Stack, hint", note: "only faint hairlines under the lower edges" },
  { id: "glass", label: "Glass stack", note: "a thin line of cool light per tile, like stacked glass plates" },
];

// Designer 2026-12-26: Aura, Ripple, Gyroscope, Helix, Radar, Field lines and Constellation removed, seven new ones
// (Thrusters ... Cutter) drawn by a shader (auras.ts); of the sectors' looks Tide, Haze, Beacon and Glitter edge, four new.
// Round 30 (designer 2026-11-22): Comet, Fountain, Glitter edge and Fireflies removed; Helix, Radar, Field
// lines and Constellation added.
// Designer 2026-12-27 (later): Original, Embers, Gather, Current and Scan removed, five new ones (Shutters ... Raised
// frame); Lock-on is the default (the designer's own choice).
export const READY_UNITS: { id: ReadyUnit; label: string; note: string }[] = [
  { id: "heartbeat", label: "Heartbeat", note: "the edge beats twice, then rests" },
  { id: "arcs", label: "Arcs", note: "small sparks of electricity jump along the edge now and then" },
  { id: "brackets", label: "Lock-on", note: "six corner marks breathe in and out, like a target held" },
  { id: "thrusters", label: "Thrusters", note: "small ion jets idle under the lower edges" },
  { id: "plasma", label: "Plasma edge", note: "two fine threads of plasma stir along the edge" },
  { id: "cells", label: "Cells", note: "a fine rim of energy cells; a slow wave of light goes round it" },
  { id: "charge", label: "Charge", note: "light climbs both sides slowly from the foot and meets at the top" },
  { id: "phase", label: "Phase shift", note: "the edge drifts apart into two faint ghosts and comes together again" },
  { id: "mist", label: "Energy mist", note: "a low mist of light lies along the inside of the edge" },
  { id: "cutter", label: "Cutter", note: "a small hot point goes slowly round the edge; the cut cools behind it" },
  { id: "shutters", label: "Shutters", note: "a short bar of light on each side slides out a little and back" },
  { id: "coil", label: "Coil", note: "two strands of light wound round the edge turn slowly" },
  { id: "stardust", label: "Stardust", note: "the finest dust lies along the edge; a slow wave makes it glitter" },
  { id: "liquid", label: "Liquid light", note: "a thread of molten light on the edge swells and thins as it creeps round" },
  { id: "lift", label: "Raised frame", note: "a thin frame of light lifts off the card, hovers, and settles again" },
];

// Round 30 (designer 2026-11-22): Embers and Light rain removed; Warp and Nebula added.
// Designer 2026-12-27 (later): Glow breath and Warp removed, Caustics and Iris new; Core is the default.
export const DARK_LOOKS: { id: DarkLook; label: string; note: string }[] = [
  { id: "plain", label: "Plain", note: "one even grey" },
  { id: "nebula", label: "Nebula", note: "dim clouds and a few stars; neighbouring sectors join into one picture" },
  { id: "orbits", label: "Orbits", note: "thin orbits round a small sun, the same on every sector, as on the back of a card" },
];
export const READY_SECTORS: { id: ReadySector; label: string; note: string }[] = [
  { id: "inner", label: "Inner glow", note: "a soft light breathes inside the edge" },
  { id: "converge", label: "Draw in", note: "faint rings close in from the edge to the middle" },
  { id: "drift", label: "Dust in light", note: "lit specks drift slowly over the plate" },
  { id: "core", label: "Core", note: "a soft light breathes in the middle of the plate" },
  { id: "pond", label: "Pond", note: "slow rings of light spread from the middle, as on still water" },
  { id: "lattice", label: "Lattice", note: "a faint grid of points on the plate, a wave of light passing over it" },
  { id: "vortex", label: "Vortex", note: "specks swirl slowly in towards the middle" },
  { id: "aurora", label: "Aurora", note: "a soft curtain of light waves gently across the plate" },
  { id: "nebula", label: "Nebula", note: "soft clouds of glowing dust churn slowly inside the plate, a few stars in them" },
  { id: "well", label: "Well", note: "faint rings and a few points of light sink slowly into the plate" },
  { id: "circuit", label: "Circuit", note: "fine faint traces; now and then a packet of light runs along one" },
  { id: "pools", label: "Plasma pools", note: "a few soft drops of light melt slowly into each other" },
  { id: "landing", label: "Landing lights", note: "small lights run in from the six corners, one soft wave at a time" },
  { id: "caustics", label: "Caustics", note: "a slow net of light lies on the plate, as on the floor of a pool" },
  { id: "iris", label: "Iris", note: "six thin blades over a light in the middle; the opening widens and closes slowly" },
];

// The Barrier on a unit (6.4; designer 2026-12-26: "It looks ok, save it just in case. Create an upgrade").
export const BARRIERS: { id: BarrierLook; label: string; note: string }[] = [
  { id: "shield", label: "Energy shell", note: "a shell of hexagonal energy cells, waves of light running over it" },
  { id: "light", label: "Light shell", note: "forms like the Energy shell, then calms down within a few seconds: clear in the middle, quieter light on its rim, so the card stays easy to read" },
  { id: "original", label: "Original", note: "a round field with arcs and specks circling in it, as it was" },
];

export const COUNTS: { id: Counts; label: string; note: string }[] = [
  { id: "shown", label: "Shown", note: "“+N beneath” and “N tiles” on the tiles" },
  { id: "hidden", label: "Hidden", note: "no tile-count words on the tiles" },
];

export const NAMES: { id: Counts; label: string; note: string }[] = [
  { id: "shown", label: "Shown", note: "the unit's name (B_03 ...) on its tile" },
  { id: "hidden", label: "Hidden", note: "no unit names on the tiles" },
];

// Round 30 (designer 2026-11-22): Inflow first and the default, as it was. Every other look has its own second
// part instead of the plasma wave (overloadPartner.ts), made to work with it, some a third; two new looks.
export const OVERLOADS: { id: OverloadLook; label: string; note: string }[] = [
  { id: "inflow", label: "Inflow", note: "energy drifting in; streams of energy particles flow in from the edge (no racing beams)" },
  { id: "original", label: "Original", note: "plasma beams race round the edge, setting it alight behind them; where two beams cross, a flash" },
  { id: "loops", label: "Solar loops", note: "arches of plasma stand on a boiling edge, particles streaming along them; each snaps with a shock ring" },
  { id: "tempest", label: "Ion tempest", note: "glowing ion clouds drift along the edge; lightning leaps between them, lighting them up, and ion rain falls in" },
  { id: "torrent", label: "Plasma torrent", note: "a thick river of particles churns round the whole edge over a glowing riverbed; spray at the corners" },
  { id: "breath", label: "Shock breath", note: "the edge breathes in, drawing motes out of the Field, then blows a shock front of particles inwards" },
  { id: "embers", label: "Ember rise", note: "embers well up from a molten bottom edge on rising heat; now and then the bed flares and spits" },
  { id: "rift", label: "Void rift", note: "violet tears open along the edges; light bends round them and streaks of the Field are pulled in" },
  { id: "pulsar", label: "Pulsar", note: "bright nodes along the edge charge, linked by crackling threads, and fire rings of particles inwards" },
  { id: "swarm", label: "Plasma swarm", note: "a swarm of energy motes flocks round the edge, gathering and scattering, leaving glowing trails" },
];

export const NEXTS: { id: NextLook; label: string; note: string }[] = [
  { id: "corner", label: "Corner", note: "its glyph badge in the lower left corner of the tile" },
  { id: "ghost", label: "Ghost", note: "its glyph faint and large inside the tile" },
  { id: "chip", label: "Chip", note: "a small “next” chip with its glyph at the foot of the tile" },
  { id: "behind", label: "Behind", note: "its glyph badge tucked just behind the unit's own badge, like a card under a card" },
];

// Round 29 (designer 2026-11-22): Charge bar, Tag, Cells and Watermark removed; new looks after Tokens,
// Glyph ring and Cells. Tokens now curve round the tile's left edges (no second column).
export const GYRO_ENERGY: { id: GyroEnergy; label: string; note: string }[] = [
  { id: "tokens", label: "Tokens", note: "one energy token per energy, curving round the tile's left edges" },
  { id: "corner", label: "Corner", note: "the number and the energy glyph in the upper left corner" },
  { id: "ring", label: "Glyph ring", note: "one lit segment per energy round the unit's glyph badge" },
  { id: "orbit", label: "Token ring", note: "small energy tokens set over the unit's glyph badge like a crown" },
  { id: "pips", label: "Pip ring", note: "a ring of pips round the glyph badge, one lit and glowing per energy" },
  { id: "honeycomb", label: "Honeycomb", note: "hexagonal energy cells packed together at the tile's left side" },
  { id: "chain", label: "Cell chain", note: "hexagonal energy cells linked in a chain, curving round the left edges" },
  { id: "string", label: "Bead string", note: "a thin thread of the energy's colour along the left edges, one glowing bead per energy" },
];

// Round 29 (designer 2026-11-22): a Feature for the End the Overload button itself (EndOverload.tsx,
// endButtonFx.ts): its shape, colour, and the effects inside and round it. Since 2027-01-02 each look also brings
// its own damage animation (Exposure).
export const END_BUTTONS: { id: EndButton; label: string; note: string }[] = [
  { id: "sun", label: "Sun", note: "a small burning sun with flares on its edge. Damage: a wave of its fire rolls out over the Field and sets each unit alight" },
  { id: "reactor", label: "Reactor", note: "a cyan hexagon: rings of particles spin round a beating core; sparks jump from its corners. Damage: power runs along conduits to each unit's sector plate, which surges up under it" },
  { id: "singularity", label: "Singularity", note: "a black hole: a disc of glowing matter whirls round it; motes spiral in from afar. Damage: a small black hole opens over each unit, crushes it and bursts" },
  { id: "orb", label: "Plasma orb", note: "a violet glass sphere: plasma threads wander inside; tendrils crackle out from it. Damage: its lightning leaps from unit to unit" },
  { id: "hazard", label: "Hazard", note: "an amber diamond: chevrons of light rise inside; a warning beacon sweeps round it. Damage: warning marks close on each unit under a stream of energy, then it strikes" },
  { id: "forge", label: "Forge", note: "a molten square: churning heat inside; embers rise from it and drift away. Damage: molten metal is thrown onto each unit, heats it white, and a hammer of light falls" },
  { id: "gate", label: "Star gate", note: "a ring with a swirling portal in it; marks light one by one round its rim. Damage: the energy of each unit is drawn out of it, through the gate" },
];

export const UNIT_INFOS: { id: UnitInfoMode; label: string; note: string }[] = [
  { id: "right", label: "Right-click", note: "right-click a unit to open its card; any click closes it" },
  { id: "slow", label: "Slower hover", note: "the card opens once the mouse has rested on a unit for 0.7 seconds" },
  { id: "shift", label: "Shift + hover", note: "hold Shift: the card of the unit under the mouse shows until you let go" },
];

/** Choices stored before the split of 2026-12-30: Insignia 2 / Painted 2 were mostly ChatGPT pictures. */
// Painted GPT and Painted Labs removed (designer 2027-01-02): a stored one reads as Painted, the default style.
const OLD_UNIT_ART: Record<string, UnitArt> = { insignia2: "insignia-gpt", painted2: "painted", "painted-gpt": "painted", "painted-labs": "painted" };

export const TURN_UNITS: { id: TurnUnitMode; label: string; note: string }[] = [
  { id: "touch", label: "Turn bar on touch", note: "on a touch screen two large buttons in a free part of the Field, so a tap on the unit is always its action; with a mouse, on the unit" },
  { id: "unit", label: "On the unit", note: "two small buttons on the unit itself, on every screen" },
  { id: "bar", label: "Turn bar everywhere", note: "the turn bar with a mouse too" },
];

export const CHOICE_LOOKS: { id: ChoiceLook; label: string; note: string }[] = [
  { id: "symbols", label: "Animated symbols", note: "no buttons: a target with the damage in it, the unit settling, chevrons that lead from the unit; tap the sector itself. One line at the foot says it in words" },
  { id: "buttons", label: "Buttons", note: "a button with words on every unit or sector you can choose" },
];

export const STACK_ORDERS: { id: StackOrder; label: string; note: string }[] = [
  { id: "bottom", label: "Bottom first", note: "as at the table: each unit you pick goes on top of the one before; the last one ends up on top" },
  { id: "top", label: "Top first", note: "the first unit you pick hovers over the sector, each next one slides in under it, then the stack lands" },
];

export const UNIT_ARTS: { id: UnitArt; label: string; note: string }[] = [
  { id: "none", label: "None", note: "today's tile: colour, glyph badge and name, no picture" },
  // Designer 2026-12-30: six styles, kept apart by where they were made. Insignia: ElevenLabs only.
  // Painted GPT and Painted Labs removed 2027-01-02 (designer); Painted is the default style since then.
  // "GPT": ChatGPT on the designer's PC, after his example pictures; "Labs": ElevenLabs gpt-image-2.6-sunburst.
  { id: "insignia", label: "Insignia", note: "a bold flat emblem, like a military patch (ElevenLabs)" },
  { id: "painted", label: "Painted", note: "painted concept art with strong outlines and wear (ElevenLabs)" },
  { id: "insignia-gpt", label: "Insignia GPT", note: "a flat military-patch emblem filling the tile, made with ChatGPT after the designer's examples" },
  { id: "insignia-labs", label: "Insignia Labs", note: "a flat military-patch emblem filling the tile, made with ElevenLabs" },
];

// Designer 2027-01-02: P_07 was drawn twice into Painted with a reference (batch 12); both stay until the designer picks one.
export const P07_PICKS: { id: P07Pick; label: string; note: string }[] = [
  { id: "a", label: "P_07 A", note: "drawn from the Painted Labs picture (hunched shell, two thick legs)" },
  { id: "b", label: "P_07 B", note: "drawn from the Painted GPT picture (hooked lip, two arched legs)" },
];

// Designer 2027-01-02: "Those 3 icons should all be of one family. They can't be different, as that just confuses."
export const TOKEN_SETS: { id: TokenSet; label: string; note: string }[] = [
  { id: "diamond", label: "Diamond", note: "a tall cut diamond in four faces" },
  { id: "splinter", label: "Splinter", note: "an uneven splinter of amber crystal, leaning to one side" },
  { id: "arrowhead", label: "Arrowhead", note: "a sharp arrowhead, one side in light" },
  { id: "slant", label: "Slant", note: "a slanted bar, like the cells of a power gauge" },
  { id: "spark", label: "Spark", note: "a star with four points" },
  { id: "mixed", label: "Mixed", note: "not one family: Strength, Shields and Damage each by its own choice below" },
];
// Each kind by itself, used only by the Mixed set. Designer 2026-12-27: animated tokens of the game's own, and pictures;
// 2027-01-02: he removed the looks that are not listed here any more (Original among them).
type TokenChoice = { id: TokenLook; label: string; note: string };
export const SHIELD_LOOKS: TokenChoice[] = [
  { id: "aegis", label: "Aegis", note: "a polished shield, one half in light, one in shade" },
  { id: "weave", label: "Hex weave", note: "cells of light in a frame, brightening one after another" },
  { id: "bubble", label: "Bubble", note: "a thin film of light in a sphere, its colours drifting" },
  { id: "crystal", label: "Ice crystal", note: "a kite of ice in four faces, a star of light where they meet" },
];
export const BOOST_LOOKS: TokenChoice[] = [
  { id: "gem", label: "Amber gem", note: "a cut gem; its facets catch a light that goes slowly round" },
  { id: "spearhead", label: "Spearhead", note: "a polished arrowhead, its edge alive with energy" },
  { id: "ingot", label: "Ingot", note: "a forged plate with two chevrons cut into it; light climbs through them" },
];
export const DAMAGE_LOOKS: TokenChoice[] = [
  { id: "fissure", label: "Molten rock", note: "burnt rock; the heat in its cracks swells and dies down" },
  { id: "shard", label: "Red shard", note: "a splinter of red glass, each face with its own light" },
  { id: "torn", label: "Torn plate", note: "a plate ripped in two, the metal glowing between the halves" },
  { id: "1", label: "Cracked shard", note: "picture: a cracked metal shard with a glowing fracture" },
  { id: "2", label: "Impact", note: "picture: an impact burst" },
];
// Designer 2026-12-27: the four Alert pictures are gone; animated looks drawn by a shader (alertLights.ts). Later the
// same day: Reactor core and Fuse kept and made brighter, the other four replaced by new ones.
export const ALERT_LOOKS: { id: AlertLook; label: string; note: string }[] = [
  { id: "original", label: "Original", note: "the first warning triangle, the tile's whole edge pulsing" },
  { id: "core", label: "Reactor core", note: "a hot core beats twice, then rests; a ring of light runs out from each beat" },
  { id: "fuse", label: "Fuse", note: "the card's lower edges burn: a glow creeps up both sides from the corner, embers fly off" },
  { id: "overcharge", label: "Overcharge", note: "lightning in a glass ball; it leaps out along the card's edges" },
  { id: "eclipse", label: "Eclipse", note: "a black disc in front of a blazing corona, a bead of light running round it" },
  { id: "detonator", label: "Detonator", note: "three claws close on a warning mark, lock with a flash, and spring open" },
  { id: "breach", label: "Breach", note: "molten cracks run up into the card from its corner with every surge" },
];
// Designer 2026-12-27: "redesign Unit level badge. This one is ugly ... the sharp edges on the badge do not suit" Pebble tiles.
export const LEVEL_LOOKS: { id: LevelLook; label: string; note: string }[] = [
  { id: "pebble", label: "Pebble", note: "a small dark plate in a gold edge, its corners as round as the tile's" },
  { id: "seal", label: "Seal", note: "a round seal of dark turned metal in a gold ring" },
  { id: "crest", label: "Crest", note: "set into the tile's top corner, following its edge" },
  { id: "original", label: "Original", note: "the first badge: a black hexagon with sharp corners" },
];
// Designer 2027-01-02: "Unit arrows that are pointing in the direction of attack -> upgrade the looks."
export const ARROW_LOOKS: { id: ArrowLook; label: string; note: string }[] = [
  { id: "blade", label: "Blade", note: "a head of dark metal in a bright steel edge, its tip red-hot" },
  { id: "tracer", label: "Tracer", note: "a polished steel head in two faces, its tip red-hot" },
  { id: "chevrons", label: "Chevrons", note: "two bars of light, white and red, a pulse running outwards through them" },
  { id: "original", label: "Original", note: "the first arrows: small black triangles" },
];
export const TOKEN_PLACES: { id: TokenPlace; label: string; note: string }[] = [
  { id: "bottom", label: "Bottom row", note: "Strength, boosted and broken ones too, in one row along the bottom of the tile, the picture's middle left clear" },
  { id: "middle", label: "Middle", note: "the same row across the middle of the tile" },
];

const KEY = "aphelion5.features";
/** Where the choices were kept while they were called "trial looks" (until 2026-11-22); read once. */
const OLD_KEY = "aphelion5.trialLooks";
// Designer 2026-11-21 (round 25): Pebble corners and the Corner next tile are the defaults; the
// tile-count words are hidden for good (their row left the Menu).
/** The ground round the sectors (designer 2027-01-02, samples to choose from; ground.ts). */
export const GROUNDS: { id: GroundLook; label: string; note: string }[] = [
  { id: "none", label: "None", note: "the black Field, as it was" },
  { id: "highlands", label: "Highlands", note: "ridges and old craters in low light; nothing moves" },
  { id: "painted", label: "Painted", note: "a painted view of the planet; cloud shadows cross it slowly" },
  { id: "dust", label: "Dust wind", note: "dunes, with dust blown over them in gusts" },
  { id: "survey", label: "Survey map", note: "height lines of the land; a sweep passes over them now and then" },
  { id: "faults", label: "Fault lines", note: "broken ground; heat breathes in the cracks and flares up in an Overload" },
];

// Designer 2027-01-02: "Add all font choices to the Feature screen for me to try ... Tektur + Saira are the default fonts."
export const FONT_PICKS: { id: FontPick; label: string; note: string }[] = [
  { id: "tektur", label: "Tektur + Saira", note: "cut corners and heavy letters; narrow, clear rules text" },
  { id: "oxanium", label: "Oxanium + Exo 2", note: "squared letters with clipped corners, like a ship's display; numbers all the same width" },
  { id: "chakra", label: "Chakra Petch + Exo 2", note: "angular and technical, a little lighter" },
  { id: "exo", label: "Exo 2", note: "one rounded, modern font for everything" },
  { id: "orbitron", label: "Orbitron + Exo 2", note: "the classic sci-fi letters, wide and round-cornered; drawn a little smaller so that words fit" },
  { id: "rajdhani", label: "Rajdhani + Exo 2", note: "narrow and thin, squared; drawn a little bigger" },
  { id: "michroma", label: "Michroma + Exo 2", note: "very wide letters in one weight only; drawn smaller so that words fit" },
  { id: "device", label: "Device font", note: "as it was: the font of your own PC, phone or tablet" },
];

const DEFAULT: Features = { fonts: "tektur", corners: "pebble", depth: "original", plateTexture: "flat", plateBorder: "none", plateHeight: "flat", tilt: "flat", readyUnit: "brackets", readySector: "core", darkLook: "plain", barrier: "light", counts: "hidden", names: "shown", overload: "inflow", ground: "none", next: "corner", gyroEnergy: "tokens", endButton: "sun", unitInfo: "right", turnUnit: "touch", choiceLook: "symbols", stackOrder: "bottom", unitArt: "painted", p07: "a", levelLook: "pebble", arrowLook: "blade", tokenPlace: "bottom", tokenSet: "diamond", shieldLook: "crystal", boostLook: "gem", damageLook: "shard", alertLook: "original" };
const subs = new Set<() => void>();

/** Which button look each damage animation went to when the two choices became one (designer 2027-01-02). */
const PAIR: Record<string, EndButton> = { chain: "orb", nova: "sun", surge: "reactor", drain: "gate", strike: "hazard" };
/**
 * The button's look out of a choice stored before that day. A button the player picked is kept. Where it was still
 * the first one (Sun) but the animation had been changed, the button that animation now belongs to. (Sun with Strike
 * was how the game came: it stays the Sun.)
 */
function withPair(button: EndButton | undefined, exposure: unknown): EndButton | undefined {
  if ((button ?? "sun") !== "sun" || exposure === "strike") return button;
  return Object.hasOwn(PAIR, String(exposure)) ? PAIR[exposure as string] : button;
}

/** The choices kept in this browser (exported for the tests). */
export function loadFeatures(): Features {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY);
    if (!raw) return DEFAULT;
    const v = JSON.parse(raw) as Partial<Features> & { v?: number; exposure?: unknown };
    const button = withPair(v.endButton, v.exposure);
    // Light shell became the default Barrier on 2026-12-27; the old default was stored with every other choice.
    if (!v.v && v.barrier === "shield") delete v.barrier;
    // Painted became the default unit art on 2027-01-02 (designer); None was stored with every other choice before.
    if ((v.v ?? 0) < 3 && v.unitArt === "none") delete v.unitArt;
    // The turn bar became the default on touch screens the same day (designer); "On the unit" was stored with every other choice.
    if ((v.v ?? 0) < 4 && v.turnUnit === "unit") delete v.turnUnit;
    // The animated symbols became the default that day too (designer); "Buttons" was stored with every other choice.
    if ((v.v ?? 0) < 5 && v.choiceLook === "buttons") delete v.choiceLook;
    return {
      fonts: FONT_PICKS.some((x) => x.id === v.fonts) ? v.fonts! : DEFAULT.fonts,
      corners: CORNERS.some((x) => x.id === v.corners) ? v.corners! : DEFAULT.corners,
      depth: DEPTHS.some((x) => x.id === v.depth) ? v.depth! : DEFAULT.depth,
      plateTexture: PLATE_TEXTURES.some((x) => x.id === v.plateTexture) ? v.plateTexture! : DEFAULT.plateTexture,
      plateBorder: PLATE_BORDERS.some((x) => x.id === v.plateBorder) ? v.plateBorder! : DEFAULT.plateBorder,
      plateHeight: PLATE_HEIGHTS.some((x) => x.id === v.plateHeight) ? v.plateHeight! : DEFAULT.plateHeight,
      tilt: TILTS.some((x) => x.id === v.tilt) ? v.tilt! : DEFAULT.tilt,
      readyUnit: READY_UNITS.some((x) => x.id === v.readyUnit) ? v.readyUnit! : DEFAULT.readyUnit,
      readySector: READY_SECTORS.some((x) => x.id === v.readySector) ? v.readySector! : DEFAULT.readySector,
      darkLook: DARK_LOOKS.some((x) => x.id === v.darkLook) ? v.darkLook! : DEFAULT.darkLook,
      barrier: BARRIERS.some((x) => x.id === v.barrier) ? v.barrier! : DEFAULT.barrier,
      counts: "hidden",
      names: NAMES.some((x) => x.id === v.names) ? v.names! : DEFAULT.names,
      overload: OVERLOADS.some((x) => x.id === v.overload) ? v.overload! : DEFAULT.overload,
      ground: GROUNDS.some((x) => x.id === v.ground) ? v.ground! : DEFAULT.ground,
      next: NEXTS.some((x) => x.id === v.next) ? v.next! : DEFAULT.next,
      gyroEnergy: GYRO_ENERGY.some((x) => x.id === v.gyroEnergy) ? v.gyroEnergy! : DEFAULT.gyroEnergy,
      endButton: END_BUTTONS.some((x) => x.id === button) ? button! : DEFAULT.endButton,
      unitInfo: UNIT_INFOS.some((x) => x.id === v.unitInfo) ? v.unitInfo! : DEFAULT.unitInfo,
      turnUnit: TURN_UNITS.some((x) => x.id === v.turnUnit) ? v.turnUnit! : DEFAULT.turnUnit,
      choiceLook: CHOICE_LOOKS.some((x) => x.id === v.choiceLook) ? v.choiceLook! : DEFAULT.choiceLook,
      stackOrder: STACK_ORDERS.some((x) => x.id === v.stackOrder) ? v.stackOrder! : DEFAULT.stackOrder,
      unitArt: UNIT_ARTS.some((x) => x.id === v.unitArt) ? v.unitArt! : (OLD_UNIT_ART[v.unitArt as string] ?? DEFAULT.unitArt),
      p07: P07_PICKS.some((x) => x.id === v.p07) ? v.p07! : DEFAULT.p07,
      levelLook: LEVEL_LOOKS.some((x) => x.id === v.levelLook) ? v.levelLook! : DEFAULT.levelLook,
      arrowLook: ARROW_LOOKS.some((x) => x.id === v.arrowLook) ? v.arrowLook! : DEFAULT.arrowLook,
      tokenPlace: TOKEN_PLACES.some((x) => x.id === v.tokenPlace) ? v.tokenPlace! : DEFAULT.tokenPlace,
      tokenSet: TOKEN_SETS.some((x) => x.id === v.tokenSet) ? v.tokenSet! : DEFAULT.tokenSet,
      // A look removed on 2027-01-02 (Original, Bolt ...) reads as the default of its kind.
      shieldLook: SHIELD_LOOKS.some((x) => x.id === v.shieldLook) ? v.shieldLook! : DEFAULT.shieldLook,
      boostLook: BOOST_LOOKS.some((x) => x.id === v.boostLook) ? v.boostLook! : DEFAULT.boostLook,
      damageLook: DAMAGE_LOOKS.some((x) => x.id === v.damageLook) ? v.damageLook! : DEFAULT.damageLook,
      alertLook: ALERT_LOOKS.some((x) => x.id === v.alertLook) ? v.alertLook! : ["2", "pillar", "sign", "countdown", "chevrons"].includes(v.alertLook as string) ? "core" : DEFAULT.alertLook,
    };
  } catch {
    return DEFAULT;
  }
}

let cur: Features = typeof window === "undefined" ? DEFAULT : loadFeatures();

export function features(): Features {
  return cur;
}

export function setFeatures(t: Partial<Features>): void {
  cur = { ...cur, ...t };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...cur, v: 5 }));
  } catch {
    // Storage blocked: the choice lasts until the page closes.
  }
  for (const f of subs) f();
}

/** Have everything drawn from the Features drawn again, nothing chosen or stored (fonts.ts: a font is ready). */
export function redrawFeatures(): void {
  for (const f of subs) f();
}

export function onFeatures(f: () => void): () => void {
  subs.add(f);
  return () => subs.delete(f);
}

/** How far each corner is rounded (or cut), as a share of the hexagon's size. */
const CORNER_R: Record<Corner, number> = { original: 0, soft: 0.07, round: 0.15, pebble: 0.27, bevel: 0.12 };

/**
 * The points of a pointy-top hexagon of `size` (centre to corner) round (cx, cy), with the chosen
 * corners. Rounded corners are arcs of a few points; bevelled ones are cut by one straight edge.
 */
export function hexOutline(cx: number, cy: number, size: number, corners: Corner = cur.corners): number[] {
  const pts: number[] = [];
  const k = CORNER_R[corners];
  if (k === 0) {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 180) * (60 * i - 30);
      pts.push(cx + size * Math.cos(a), cy + size * Math.sin(a));
    }
    return pts;
  }
  // Each corner: the two points at distance d along its edges, joined by an arc (or a straight cut).
  const d = size * k;
  const steps = corners === "bevel" ? 1 : 6;
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30);
    const px = cx + size * Math.cos(a);
    const py = cy + size * Math.sin(a);
    const prev = (Math.PI / 180) * (60 * (i - 1) - 30);
    const next = (Math.PI / 180) * (60 * (i + 1) - 30);
    const ux = cx + size * Math.cos(prev) - px;
    const uy = cy + size * Math.sin(prev) - py;
    const vx = cx + size * Math.cos(next) - px;
    const vy = cy + size * Math.sin(next) - py;
    const ax = px + (ux / size) * d;
    const ay = py + (uy / size) * d;
    const bx = px + (vx / size) * d;
    const by = py + (vy / size) * d;
    // A quadratic curve from a to b with the corner as its control point.
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      if (steps === 1) {
        pts.push(t === 0 ? ax : bx, t === 0 ? ay : by);
        continue;
      }
      const m = 1 - t;
      pts.push(m * m * ax + 2 * m * t * px + t * t * bx, m * m * ay + 2 * m * t * py + t * t * by);
    }
  }
  return pts;
}

/** A point at share `u` (0..1) of the way round the outline of hexOutline's points. */
export function alongOutline(pts: number[], u: number): { x: number; y: number } {
  const n = pts.length / 2;
  const lens: number[] = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const l = Math.hypot(pts[2 * j]! - pts[2 * i]!, pts[2 * j + 1]! - pts[2 * i + 1]!);
    lens.push(l);
    total += l;
  }
  let want = (((u % 1) + 1) % 1) * total;
  for (let i = 0; i < n; i++) {
    if (want <= lens[i]! || i === n - 1) {
      const j = (i + 1) % n;
      const f = lens[i]! ? Math.min(1, want / lens[i]!) : 0;
      return { x: pts[2 * i]! + (pts[2 * j]! - pts[2 * i]!) * f, y: pts[2 * i + 1]! + (pts[2 * j + 1]! - pts[2 * i + 1]!) * f };
    }
    want -= lens[i]!;
  }
  return { x: pts[0]!, y: pts[1]! };
}

/**
 * The Features in the order the Menu and the Features page show them (designer 2026-11-22). `unlock`
 * will name the achievement that gives a Feature to the player (later; none yet: every Feature is open).
 */
export interface FeatureRow<K extends keyof Features = keyof Features> {
  key: K;
  title: string;
  about: string;
  list: { id: Features[K]; label: string; note: string }[];
  unlock?: string;
}

export const FEATURE_ROWS: FeatureRow[] = [
  { key: "fonts", title: "Fonts", about: "The letters of the whole game: the first font for titles, buttons and numbers, the second for rules and longer text.", list: FONT_PICKS },
  { key: "unitArt", title: "Unit art (test batch)", about: "A picture of the unit on its tile, in one of four styles to compare. Only some units have pictures so far; the others keep today's tile.", list: UNIT_ARTS },
  { key: "p07", title: "P_07 picture (to choose)", about: "Which of the two Painted pictures shows on the Sleeper P_07, until one is chosen.", list: P07_PICKS },
  { key: "levelLook", title: "Unit level badge", about: "The badge with a unit's Level in its tile's top corner.", list: LEVEL_LOOKS },
  { key: "arrowLook", title: "Attack arrows", about: "The arrows on a unit's sides: where it Attacks.", list: ARROW_LOOKS },
  { key: "tokenPlace", title: "Token place", about: "Where a unit's Strength, Shields and Damage sit on its tile.", list: TOKEN_PLACES },
  { key: "tokenSet", title: "Strength, Shields and Damage", about: "One family of icons. Count them to read a unit's Strength: a plain one is 1, one in a shell of light is 1 from a Boost (green: a Bio-shield), a broken one is 1 lost to Damage.", list: TOKEN_SETS },
  { key: "boostLook", title: "Mixed set: Strength", about: "The look of a unit's Strength pieces, when the set above is Mixed.", list: BOOST_LOOKS },
  { key: "shieldLook", title: "Mixed set: Shields", about: "The look of boosted Strength, when the set above is Mixed; Bio-shields are the same in green.", list: SHIELD_LOOKS },
  { key: "damageLook", title: "Mixed set: Damage", about: "The look of Strength lost to Damage, when the set above is Mixed.", list: DAMAGE_LOOKS },
  { key: "alertLook", title: "Alert", about: "The Alert token on a unit's bottom corner, and the light on the card near it.", list: ALERT_LOOKS },
  { key: "corners", title: "Tile corners", about: "How round the hexagons of units and sectors are.", list: CORNERS },
  { key: "plateTexture", title: "Plate texture", about: "What the plates of units and sectors are made of.", list: PLATE_TEXTURES },
  { key: "plateBorder", title: "Plate border", about: "The frame round each plate.", list: PLATE_BORDERS },
  { key: "plateHeight", title: "Plate height", about: "How thick the plates are: their side shows under the lower edges.", list: PLATE_HEIGHTS },
  { key: "tilt", title: "Board tilt", about: "The whole board leans back, its far rows a little smaller. It lies flat for the big celebrations, then leans back again.", list: TILTS },
  { key: "depth", title: "Stack depth", about: "How deep a sector's stack looks: a few tiles or many, at a glance. Not shown while Plate height is on.", list: DEPTHS },
  { key: "darkLook", title: "Dark sectors", about: "The picture on a sector whose top tile is face down.", list: DARK_LOOKS },
  { key: "readyUnit", title: "Ready to tap: units", about: "The animation on a unit you can use now.", list: READY_UNITS },
  { key: "readySector", title: "Ready to tap: sectors", about: "The animation on a Dark or Cleared sector you can use now.", list: READY_SECTORS },
  { key: "barrier", title: "Barrier", about: "The field round a unit that has a Barrier.", list: BARRIERS },
  { key: "names", title: "Unit names", about: "The unit's name (B_03, S_12 ...) on its tile.", list: NAMES },
  { key: "ground", title: "Field background (to choose)", about: "The ground of Aphelion 5 round the sectors, seen from above. None keeps the black Field.", list: GROUNDS },
  { key: "overload", title: "Overload edge", about: "The energy round the Field's edge during an Overload.", list: OVERLOADS },
  { key: "next", title: "Next tile", about: "Where a sector's next tile shows once you have looked at it.", list: NEXTS },
  { key: "gyroEnergy", title: "Energy Gyro reward", about: "How an Energy Gyro shows the energy you gain by destroying it.", list: GYRO_ENERGY },
  { key: "endButton", title: "Overload End", about: "The End the Overload button and the damage that follows: every unit alone on its sector plate takes 1 damage (9.3), each button in its own way. Choose one to see both.", list: END_BUTTONS },
  { key: "unitInfo", title: "Unit info on PC", about: "How the mouse opens a unit's card. On a touch screen it is always a long tap.", list: UNIT_INFOS },
  { key: "turnUnit", title: "Turning a unit", about: "Where the turn buttons of a unit you just revealed are.", list: TURN_UNITS },
  { key: "choiceLook", title: "Choosing a unit or sector", about: "What shows on the units and sectors you can choose: where to deal damage, put, move, Reveal and so on.", list: CHOICE_LOOKS },
  { key: "stackOrder", title: "Putting units back", about: "Which unit you pick first when you put units back on a sector (Bay 3, Gravity Well). The same stacks are possible either way.", list: STACK_ORDERS },
] as FeatureRow[];
