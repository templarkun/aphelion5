/**
 * "Reveal a unit? (0 of up to 3 so far)" without a Yes / No (designer 2026-12-27): the sectors that
 * can be revealed are shown at once, and tapping one answers both questions (yes, that sector).
 * Undefined when the next question is not a plain choice of one sector, or when saying yes would
 * already show something hidden (one legal sector, answered by itself): then Yes / No is asked.
 */

import type { GameData } from "../data/index.js";
import type { Question } from "../engine/questions.js";
import { type Game, playAnswer } from "../engine/save.js";
import { askText, sourceName, sourceOf } from "./askWords.js";

const REVEAL = /\bReveal (?:a|another) unit\? \((\d+) (?:of up to (\d+) )?so far\)/;

export interface RevealAsk {
  sectors: readonly string[];
  title: string;
  /** Revealed so far. */
  done: number;
}

export function revealAsk(data: GameData, game: Game, q: Question | undefined): RevealAsk | undefined {
  if (q?.kind !== "yesno" || game.view.status !== "question") return undefined;
  const m = REVEAL.exec(q.prompt);
  if (!m) return undefined;
  const yes = playAnswer(data, game, { kind: "yesno", value: true });
  const next = yes.game.view;
  if (yes.result.status === "illegal" || yes.result.status === "blocked" || next.status !== "question") return undefined;
  if (next.question.kind !== "sectors" || next.question.max !== 1 || next.state.hiddenInfo !== game.view.state.hiddenInfo) return undefined;
  const src = sourceOf(q.prompt, q.rule) ?? askText(q.prompt, q.rule).from;
  return { sectors: next.question.options, title: `${sourceName(src, data)}: Reveal ${m[2] === "1" ? "a unit" : m[2] ? `up to ${m[2]} units` : "any number of units"}${m[2] === "1" ? "" : `, ${m[1]} so far`}`, done: Number(m[1]) };
}
