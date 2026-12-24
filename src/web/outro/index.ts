/**
 * The outros, and which Company gets which (designer 2026-11-16: "one Outro for each upcoming
 * Company. I will later decide which company will have which outro").
 *
 * To add an outro: make its component beside these (it takes OutroProps, types.ts, and nothing
 * else), list it in OUTROS. To give it to a Company: write the Company's id and the outro's id
 * into OUTRO_OF_COMPANY. A Company with no entry gets DEFAULT_OUTRO. See README.md.
 */

import { TerraformerVictoryOutro } from "./TerraformerVictoryOutro.js";
import { TerraformerVictoryOutro2, TerraformerVictoryOutro2First } from "./TerraformerVictoryOutro2.0.js";
import { SurfaceTerraformFirstOutro, SurfaceTerraformOutro } from "./SurfaceTerraformOutro.js";
import { OrbitalClaimFirstOutro, OrbitalClaimOutro } from "./OrbitalClaimOutro.js";
import { SignalLostFirstOutro, SignalLostOutro, WithdrawalFirstOutro, WithdrawalOutro } from "./LossOutro.js";
import { HomecomingFirstOutro, HomecomingOutro, StarChartFirstOutro, StarChartOutro, SunforgeFirstOutro, SunforgeOutro, VoidSealFirstOutro, VoidSealOutro } from "./VictoryFilmOutro.js";
import { pickLossOutro } from "./loss/timeline.js";
import type { OutroDef } from "./types.js";

export type { CampaignStats, CompanyTheme, MissionStat, ModuleStat, OutroDef, OutroProps } from "./types.js";

export const OUTROS: OutroDef[] = [
  {
    id: "terraformer2",
    name: "Terraformer 2.0",
    note: "Industrial terraforming: the pylons are lowered out of the bay, turn upright and come down on braking thrusters; they anchor, fire their beams, and the toxic storm clears in rings over ocean and green land. The sun breaks over the edge, the camera skims the new coast while the living land runs out to the horizon, then rises until the whole blue and green world lies below.",
    Component: TerraformerVictoryOutro2,
  },
  {
    // Designer 2026-11-19: the third, on the surface, going on from 2.0. In System options only until the designer says.
    id: "surface",
    name: "Surface Terraform",
    note: "On the planet's surface after 2.0, seen as a recon feed: three brutalist spires fire ion plumes into an ochre dust storm, carve an eye in it, cold sunlight breaks through; water fills the dark canyon and the basalt turns wet and mineral-rich. The camera flies low down the first river, between the spires, and out of the canyon over a new sea with the other pylons standing in it.",
    Component: SurfaceTerraformOutro,
  },
  {
    // Designer 2026-11-19: the fourth, a corporate-military claim from orbit. In System options only until the designer says.
    id: "orbital",
    name: "Orbital Claim",
    note: "The Company claims the sector from orbit: a beacon beam climbs from the liberated sector into space, the capital ship glides in over it and her clamps close on it; twelve relay satellites weave a lattice and a wave of hexagonal borders sweeps over the curve of the ground, the Company's lights coming up inside. Then the Company builds: spires of blades and light rise hexagon by hexagon while the camera flies low between them; a beacon for each mission won lights along the horizon, the grid runs round the world, and the sun comes up over it.",
    Component: OrbitalClaimOutro,
  },
  {
    // Designer 2026-11-27: two more, generic for any Company. In System options only until the designer says.
    id: "homecoming",
    name: "Homecoming",
    note: "The Flagship drops out of its jump and runs past the camera towards the home station, a great wheel over a night world full of city lights; an honour guard of escorts pulls in and spirals round her. The world answers: a stream of light climbs from its cities for each mission won and builds a length of the station that was still missing. Once the clamps lock, those lights race round her and weave a shell of energy cells, and a wave of light wakes the whole world.",
    Component: HomecomingOutro,
  },
  {
    id: "starchart",
    name: "Star Chart",
    note: "The Campaign written into the sky: the Flagship charges her drive and jumps; the light she has become runs the Campaign's road and a star lights where each mission was won, with a companion per Threat column. She drops out of the jump beside them; streams of light draw the constellation, a star chart unfolds round it, a new star is born; the camera flies far back until a whole galaxy turns in view, and a wave of the Company's light crosses it.",
    Component: StarChartOutro,
  },
  {
    // Designer 2026-11-28: "a spectacular end-of-campaign victory outro ... Be ambitious." The longest, in five acts.
    id: "sunforge",
    name: "Sunforge",
    note: "The Company seals the system's star in a shell of hexagonal panels: the swarm builds it, one keystone per mission won closes the last gap, total eclipse; the seams ignite, polar jets erupt, and the Company's light spreads across the whole system.",
    Component: SunforgeOutro,
  },
  {
    // Designer 2026-12-05: "Create another spectacular end-of-campaign victory outro animation ... be ambitious." Five acts.
    id: "voidseal",
    name: "Void Seal",
    note: "The Flagship slides in overhead towards a void that has swallowed the starlight: one anchor per mission won strikes its smouldering edge, threads of light weave a web over it that draws it closed, the lance fires; it collapses, and a wave of light brings back every star and the nebula it had hidden.",
    Component: VoidSealOutro,
  },
  {
    // Kept as it was for comparison (designer 2026-11-17: "leave this version in the menu for me to see").
    id: "terraformer",
    name: "Terraformer 1.0",
    note: "The Company claims the planet: pylons fall from the ship, their shock waves turn the dark ground into a lit sector, the sun rises.",
    Component: TerraformerVictoryOutro,
  },
];

/**
 * Earlier versions of outros drawn anew (designer 2026-12-24), unchanged, to compare with in the Animations
 * gallery only: no game ever plays one.
 */
export const FIRST_OUTROS: (OutroDef & { of: string })[] = [
  { id: "orbital-first", of: "orbital", name: "Orbital Claim, first version", note: "The film as it was before 24 December 2026, with each Company's own ship, kept unchanged to compare with the new one.", Component: OrbitalClaimFirstOutro },
  { id: "homecoming-first", of: "homecoming", name: "Homecoming, first version", note: "The film as it was before 24 December 2026, kept unchanged to compare with the new one.", Component: HomecomingFirstOutro },
  { id: "surface-first", of: "surface", name: "Surface Terraform, first version", note: "The film as it was before 24 December 2026, kept unchanged to compare with the new one.", Component: SurfaceTerraformFirstOutro },
  { id: "terraformer2-first", of: "terraformer2", name: "Terraformer 2.0, first version", note: "The film as it was before 24 December 2026, kept unchanged to compare with the new one.", Component: TerraformerVictoryOutro2First },
  { id: "starchart-first", of: "starchart", name: "Star Chart, first version", note: "The film as it was before 24 December 2026, kept unchanged to compare with the new one.", Component: StarChartFirstOutro },
  { id: "sunforge-first", of: "sunforge", name: "Sunforge, first version", note: "The film as it was before 24 December 2026, kept unchanged to compare with the new one.", Component: SunforgeFirstOutro },
  { id: "voidseal-first", of: "voidseal", name: "Void Seal, first version", note: "The film as it was before 24 December 2026, kept unchanged to compare with the new one.", Component: VoidSealFirstOutro },
  { id: "signal-first", of: "signal", name: "Signal Lost, first version", note: "The film as it was before 24 December 2026, kept unchanged to compare with the new one.", Component: SignalLostFirstOutro, kind: "loss" },
  { id: "withdrawal-first", of: "withdrawal", name: "Withdrawal, first version", note: "The film as it was before 24 December 2026, kept unchanged to compare with the new one.", Component: WithdrawalFirstOutro, kind: "loss" },
];

/** The first in the list, used only when nothing else fits (an empty pool). */
export const DEFAULT_OUTRO = "terraformer2";

/**
 * A won Campaign plays one of these, picked at random each time, for any Company (designer 2026-11-27:
 * "leave them as a random ending for any of the company. I will assign them in the very end of
 * development"; Sunforge added 2026-11-28, Void Seal 2026-12-05). Terraformer 1.0 is left out: it is kept only to compare with 2.0 (System options).
 */
export const VICTORY_POOL = ["terraformer2", "surface", "orbital", "homecoming", "starchart", "sunforge", "voidseal"] as const;

/** Company id -> outro id. THE DESIGNER'S CHOICE, deferred to the end of development (2026-11-27): empty, so every Company gets one from VICTORY_POOL at random. */
export const OUTRO_OF_COMPANY: Record<string, string> = {};

/**
 * The loss outros (designer 2026-11-24): a lost or conceded game plays one of these, picked at random
 * each time (`lossOutroFor`). Generic: the same for every Company and every Campaign, for a loss and a
 * concede alike.
 */
export const LOSS_OUTROS: OutroDef[] = [
  {
    id: "signal",
    name: "Signal Lost",
    note: "The sector on the Flagship's tactical table, a land of light on her dark bridge: crimson swarms pour in and the sectors fall one by one, the consoles go out, the picture tears; the last beacon bursts and the display collapses to a line, then a point. Only the burning world outside the window is left.",
    Component: SignalLostOutro,
    kind: "loss",
  },
  {
    id: "withdrawal",
    name: "Withdrawal",
    note: "The capital ship over a world whose lights go out under spreading veins of heat: siege lances and seeker swarms tear burning breaches into her hull while the evacuation craft climb, every hit shakes the picture; the hull is breached amidships, the jump, her wreckage drifting over the burning world.",
    Component: WithdrawalOutro,
    kind: "loss",
  },
];

/** One of VICTORY_POOL at random; `r` in 0..1 (Math.random by default). */
export function pickVictoryOutro(r: number = Math.random()): string {
  return VICTORY_POOL[Math.min(VICTORY_POOL.length - 1, Math.floor(Math.max(0, r) * VICTORY_POOL.length))]!;
}

/** A won Campaign: the outro named (System options), else the Company's own (none yet), else one of VICTORY_POOL at random. */
export function outroFor(companyId: string, outroId?: string, r?: number): OutroDef {
  const byId = (id: string | undefined) => OUTROS.find((o) => o.id === id);
  const any = [...LOSS_OUTROS, ...FIRST_OUTROS].find((o) => o.id === outroId);
  return byId(outroId) ?? any ?? byId(OUTRO_OF_COMPANY[companyId]) ?? byId(pickVictoryOutro(r)) ?? byId(DEFAULT_OUTRO) ?? OUTROS[0]!;
}

/** A lost or conceded game: the loss outro named (System options), else one of the two at random; `r` in 0..1. */
export function lossOutroFor(outroId?: string, r?: number): OutroDef {
  return [...LOSS_OUTROS, ...FIRST_OUTROS].find((o) => o.kind === "loss" && o.id === outroId) ?? LOSS_OUTROS.find((o) => o.id === pickLossOutro(r)) ?? LOSS_OUTROS[0]!;
}
