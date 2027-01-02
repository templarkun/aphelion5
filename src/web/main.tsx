import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";
import "./styles.css";
import "./prompts.css"; // questions, tags and pop-ups over the Field (after styles.css)
import "./briefing/briefing.css"; // after styles.css: the briefing resets the game's button look
import "./briefing/styles/intro1/style.css"; // the colours of each style, after the shared sheet
import "./briefing/styles/intro2/style.css";
import "./briefing/deck.css"; // the Campaign screen's planet, road and list
import "./outro/outro.css"; // the outros and the Campaign Debrief (after the styles: it uses their --bf-* shapes)
import "./celebrate/celebrate.css"; // the mission celebrations
import { loadGlyphs } from "./glyphs.js";
import { loadUnitArt } from "./unitArt.js";
import { loadTokenArt } from "./tokenArt.js";

// The art pictures are inside the page; load them before the first drawing.
void Promise.all([loadGlyphs(), loadUnitArt(), loadTokenArt()]).then(() =>
  createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
  ),
);
