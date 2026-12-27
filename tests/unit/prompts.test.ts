/** The words of the question bar and the merged "Reveal a unit?" (tests/batch14.txt T14_GUI_01-07). */
import { describe, expect, it } from "vitest";
import { loadGameData } from "../../src/data/nodeLoad.js";
import { newRng } from "../../src/engine/rng.js";
import { playAnswer, startGame } from "../../src/engine/save.js";
import { emptyProfile } from "../../src/engine/state.js";
import { askText, plainSectors, sectorsIn, sourceName, verbOf } from "../../src/web/askWords.js";
import { revealAsk } from "../../src/web/revealAsk.js";
import { randomAnswer } from "./campaignFuzz.js";

const data = loadGameData();

describe("the words of a question", () => {
  it("names the source as the player knows it", () => {
    expect(sourceName("V2_BAY4")).toBe("Bay 4");
    expect(sourceName("C1_ORDER_3")).toBe("Order 3");
    expect(sourceName("Module 78", data)).toBe("Signal Jammer");
    expect(sourceName("F_08")).toBe("F_08");
    expect(askText("Signal Jammer: choose one.", "Module 78").title).toBe("Signal Jammer: choose one");
  });
  it("says 'the lit sector' in place of coordinates, only when one sector is meant", () => {
    expect(plainSectors("Put it face down at the bottom of (1,-1)?")).toBe("Put it face down at the bottom of the lit sector?");
    expect(plainSectors("From (0,0) to (0,1)")).toBe("From (0,0) to (0,1)");
    expect(sectorsIn("a (0,1) b (-1,2)")).toEqual(["0,1", "-1,2"]);
  });
  it("calls a Fuse token by its kind", () => {
    expect(verbOf("Mortar on B_01 in (0,0)")).toEqual({ label: "Mortar", tone: "damage" });
  });
});

describe('"Reveal a unit?" answered on the sectors', () => {
  it("offers exactly the sectors asked for after Yes, and both answers are legal", () => {
    let seen = 0;
    for (let seed = 1; seed < 60 && seen < 3; seed++) {
      const rng = newRng(seed * 7 + 1);
      let g = startGame(data, { seed, date: "2026-12-27", profile: emptyProfile(), developerMode: false, autoAnswer: true });
      for (let n = 0; n < 300 && g.view.status === "question"; n++) {
        const q = g.view.question;
        const ask = revealAsk(data, g, q);
        if (ask) {
          seen++;
          const yes = playAnswer(data, g, { kind: "yesno", value: true });
          expect(yes.game.view.state.hiddenInfo).toBe(g.view.state.hiddenInfo);
          const then = playAnswer(data, yes.game, { kind: "sectors", value: [ask.sectors[0]!] });
          expect(["illegal", "blocked"]).not.toContain(then.result.status);
          expect(then.game.view.state.hiddenInfo).toBeGreaterThan(g.view.state.hiddenInfo);
          break;
        }
        const res = playAnswer(data, g, randomAnswer(rng, q));
        if (res.result.status === "illegal" || res.result.status === "blocked") break;
        g = res.game;
      }
    }
    expect(seen).toBeGreaterThan(0);
  }, 60000);
});
