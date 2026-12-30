/**
 * Small icons for the game's prompts and tags (designer 2026-12-27: the old bubbles replaced):
 * one per kind of action, found from its words ("Reveal", "2 damage", "Swap" ...).
 */

import { ArrowDownToLine, ArrowLeftRight, ArrowUpToLine, BadgeCheck, Ban, BellOff, Check, ChevronsUp, CircleDot, Crosshair, Droplets, Eye, Flame, Footprints, Hand, Hexagon, type LucideIcon, Play, Radio, Rocket, ScanEye, Shield, ShieldOff, Sparkles, Swords, Timer, TriangleAlert, Trash2, Undo2, Wrench, X, Zap } from "lucide-react";

const RULES: [RegExp, LucideIcon][] = [
  [/^(yes|confirm|done)\b/i, Check],
  [/^(no|cancel|skip|stop|none|choose none|run none|place none)\b/i, X],
  [/^start again|supply/i, Undo2],
  [/^claim/i, BadgeCheck],
  [/^keep/i, X],
  [/heat wave|\bheat\b/i, Flame],
  [/alert is/i, TriangleAlert],
  [/remove .*barrier/i, ShieldOff],
  [/remove .*alert|alert token from/i, BellOff],
  [/repair|overhaul|remove .*damage/i, Wrench],
  [/upgrade point/i, Sparkles],
  [/bio-shield|shield/i, Shield],
  [/\btick\b|mortar|feedback|goes off/i, Timer],
  [/attack/i, Swords],
  [/destroy|damage/i, Crosshair],
  [/discard/i, Trash2],
  [/boost/i, ChevronsUp],
  [/swap/i, ArrowLeftRight],
  [/teleport/i, Radio],
  [/jump/i, Rocket],
  [/\bmove\b/i, Footprints],
  [/reveal/i, Eye],
  [/\blook\b/i, ScanEye],
  [/drain/i, Droplets],
  [/energy/i, Zap],
  [/bottom/i, ArrowDownToLine],
  [/\btop\b/i, ArrowUpToLine],
  [/resolve|activate|\brun\b|use/i, Play],
  [/make ready|ready/i, Zap],
  [/\btake\b|put here/i, Hand],
  [/not usable|no unit/i, Ban],
  [/level|sector|row/i, Hexagon],
];

/** The icon for an action's words; a plain dot when nothing fits. */
export function HudIcon({ text, className }: { text: string; className?: string }) {
  const Icon = RULES.find(([re]) => re.test(text))?.[1] ?? CircleDot;
  return <Icon className={`hud-icon ${className ?? ""}`} aria-hidden strokeWidth={2.2} />;
}
