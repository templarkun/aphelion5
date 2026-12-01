// Plays an animation from the Animations gallery for the browser checks (designer 2026-12-01: the
// System options preview lists were removed; the gallery is the one place to play them).
//   openGallery(pg)                           the Command Deck's clapperboard button
//   playOutro(pg, id)                         an outro (OUTROS / LOSS_OUTROS id); returns the card's label
//   playCelebration(pg, kind, omega, piece, win)  a kill, a win (played on `omega`) or a Salvage milestone;
//                                             "both" (a kill then the win in one answer) has no card and goes
//                                             through the page's test hook window.__previewCelebration.

export async function openGallery(pg) {
  if (!(await pg.locator("[data-page=animations]").count())) await pg.click("[data-action=open-animations]");
  await pg.waitForSelector("[data-page=animations] [data-anim-play]", { timeout: 10000 });
}

async function press(pg, id) {
  const c = pg.locator(`[data-anim-play="${id}"]`);
  await c.scrollIntoViewIfNeeded();
  const label = (await c.getAttribute("aria-label")) ?? "";
  await c.click();
  return label;
}

export async function playOutro(pg, id) {
  await openGallery(pg);
  return press(pg, `outro-${id}`);
}

/** How many outro cards the gallery lists. */
export const outroCards = (pg) => pg.locator('[data-anim-play^="outro-"]').count();
/** How many celebration cards (kills, wins, Salvage milestones) the gallery lists. */
export const celebrationCards = (pg) => pg.locator('[data-anim-play^="kill-"], [data-anim-play^="win-"], [data-anim-play^="salvage-"]').count();

export async function playCelebration(pg, kind, omega = "Alpha", piece = "", win = "") {
  if (kind === "both") {
    await pg.evaluate((what) => window.__previewCelebration?.(what), { kind, omega, piece, win, label: `${piece}, then ${win}` });
    return;
  }
  await openGallery(pg);
  if (kind === "win") {
    await pg.locator(`[data-win-on=${omega}]`).click();
    await press(pg, `win-${win}`);
  } else await press(pg, omega === "Salvage" ? `salvage-${piece}` : `kill-${piece}`);
}
