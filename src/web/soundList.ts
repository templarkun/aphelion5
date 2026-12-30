/**
 * Every sound of the gameplay (designer 2026-12-25), and where it is used, in plain words. The intros',
 * outros' and celebrations' own sounds are not here. The Sound workbench (docs/next-sessions.md item 14)
 * and the designer's listening page are made from this list; `tests/unit/soundList.test.ts` fails when
 * a gameplay sound is missing from it or has no file.
 *
 * `name`: sfx-<name>.mp3 and its versions (-2, -3 ...), one played at random.
 */
export interface GameSound {
  name: string;
  title: string;
  /** Where the player hears it. */
  where: string;
}
export interface SoundGroup {
  title: string;
  /** The file its sounds travel in (scripts/build-packs.mjs). */
  pack: string;
  sounds: GameSound[];
}

export const GAME_SOUNDS: SoundGroup[] = [
  {
    title: "Flagship and Modules",
    pack: "flagship",
    sounds: [
      { name: "rail", title: "Flagship Bay shot", where: "A Bay ability hits a unit (not the laser of the Support Vessel's Bay 1)" },
      { name: "laser", title: "Laser", where: "The Support Vessel's Bay 1 hits a unit" },
      { name: "missile", title: "Order missile", where: "An Order hits a unit" },
      { name: "module-yellow", title: "Yellow Module", where: "A Yellow Module hits a unit" },
      { name: "module-red", title: "Red Module", where: "A Red Module hits a unit" },
      { name: "module-blue", title: "Blue Module", where: "A Blue Module hits a unit" },
      { name: "tractor", title: "Tractor beam", where: "A Bay, Order or Module moves or swaps a unit" },
      { name: "scan", title: "Scan", where: "A Bay, Order or Module looks at tiles" },
      { name: "flagship-hit", title: "Flagship hit", where: "Your Flagship takes damage" },
      { name: "overhaul", title: "Overhaul", where: "Your Flagship is overhauled" },
    ],
  },
  {
    title: "Units firing",
    pack: "shots",
    sounds: [
      { name: "shot-sentinel", title: "Sentinel shot", where: "A Sentinel's Alert deals damage" },
      { name: "shot-flare", title: "Flare shot", where: "A Flare's Alert deals damage" },
      { name: "shot-sleeper", title: "Sleeper shot", where: "A Sleeper deals damage" },
      { name: "shot-gyro", title: "Gyro shot", where: "A Gyro deals damage" },
      { name: "shot-omega", title: "Omega shot", where: "An Omega unit deals damage" },
      { name: "shot-mecha", title: "Mecha shot", where: "A Mecha's ability or upgrade deals damage without an Attack" },
      { name: "fuse-blast", title: "Fuse goes off", where: "A Fuse token (Tick, Mortar, Feedback) deals its damage" },
      { name: "fizzle", title: "Fizzle", where: "An Alert changes nothing" },
    ],
  },
  {
    title: "Mecha and movement",
    pack: "moves",
    sounds: [
      { name: "move", title: "Move", where: "A unit moves, walks or swaps" },
      { name: "teleport", title: "Teleport", where: "A unit is teleported" },
      { name: "turn", title: "Turn", where: "A unit turns" },
      { name: "mecha-land", title: "Mecha lands", where: "A Mecha arrives after a move" },
      { name: "mecha-attack", title: "Mecha Attack", where: "A Mecha charges into its target" },
      { name: "ally-drop", title: "Allied Drop", where: "The Ally's Mecha falls onto the Field" },
    ],
  },
  {
    title: "What happens to units",
    pack: "units",
    sounds: [
      { name: "hit", title: "Hit", where: "A unit takes damage" },
      { name: "shield-block", title: "Shield stops a hit", where: "Shields or a Barrier take all the damage" },
      { name: "destroyed", title: "Destroyed", where: "A unit is destroyed" },
      { name: "wreck", title: "Wreck", where: "An Omega unit is destroyed and stays as a Wreck" },
      { name: "shield-up", title: "Shield gained", where: "A unit gains a Shield or Bio-shield" },
      { name: "repair", title: "Repair", where: "Damage is removed from a unit or from your Flagship" },
      { name: "boost", title: "Boost", where: "A unit is Boosted" },
      { name: "barrier", title: "Barrier", where: "A Barrier is placed" },
      { name: "fuse-set", title: "Fuse placed", where: "A Fuse token is placed on a unit" },
      { name: "gyro-drain", title: "Gyro drained", where: "A Gyro is drained" },
    ],
  },
  {
    title: "Tiles and Alerts",
    pack: "tiles",
    sounds: [
      { name: "reveal", title: "Reveal", where: "A tile is revealed" },
      { name: "reveal-omega", title: "Omega revealed", where: "An Omega unit is revealed" },
      { name: "uncover", title: "Uncovered", where: "A tile beneath comes to light" },
      { name: "alert", title: "Alert ready", where: "Alerts light up" },
      { name: "sleeper-wake", title: "Sleeper wakes", where: "A Sleeper becomes active" },
    ],
  },
  {
    title: "Energy and Heat",
    pack: "energy",
    sounds: [
      { name: "energy", title: "Energy placed", where: "Energy lands on a Module" },
      { name: "heat-gain", title: "Heat gained", where: "Your Heat goes up" },
      { name: "heat-pay", title: "Heat paid", where: "Your Heat goes down" },
      { name: "heat-ray", title: "Heat Wave", where: "Heat Wave hits a Bot" },
      { name: "meltdown", title: "Meltdown", where: "A Meltdown" },
    ],
  },
  {
    title: "Overload, Anomalies, mission",
    pack: "overload",
    sounds: [
      { name: "overload-start", title: "Overload starts", where: "An Overload begins" },
      { name: "overload-end", title: "Overload ends", where: "The Overload is over" },
      { name: "end-button", title: "End the Overload", where: "The End the Overload button is pressed" },
      { name: "exposure", title: "Exposure", where: "Exposure hits the units at Overload End" },
      { name: "claim", title: "Anomaly claimed", where: "You claim an Anomaly" },
      { name: "trophy", title: "Trophy", where: "A Trophy lands in the Mission bar" },
    ],
  },
  {
    title: "Setup and Upgrades",
    pack: "setup",
    sounds: [
      { name: "gate", title: "Logo gate", where: "The gate shuts when you confirm a step" },
      { name: "threat-up", title: "Threat added", where: "Threat screen: a column is added" },
      { name: "threat-down", title: "Threat removed", where: "Threat screen: a column is removed" },
      { name: "chip-in", title: "Module plugged in", where: "Expansion modules: one is switched on" },
      { name: "chip-out", title: "Module pulled out", where: "Expansion modules: one is switched off" },
      { name: "upgrade", title: "Upgrade point", where: "Upgrade sheet: a point lands in its slot" },
      { name: "upgrade-online", title: "Upgrade online", where: "Upgrade sheet: an upgrade is full" },
    ],
  },
  {
    title: "Buttons",
    pack: "buttons",
    sounds: [
      { name: "tap", title: "Tap", where: "Any button; a choice or a confirm in the menus" },
      { name: "back", title: "Back", where: "Back, or a pop-up closes" },
      { name: "popup", title: "Pop-up", where: "A pop-up or an information card opens" },
    ],
  },
];

/** The list's names, in order. */
export const GAME_SOUND_NAMES = GAME_SOUNDS.flatMap((g) => g.sounds.map((s) => s.name));
