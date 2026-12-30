/**
 * Which Field the effects look at (Soundbooth, step 2, 2026-12-29). An effect finds the things it starts from or
 * ends at on the page: a Bay's button, a Module's card, the Field. Usually there is one Field; a preview played over an
 * open game (the Soundbooth's small Field, a gallery preview) marks its own part of the page with `data-scope`, and
 * then only that part counts: the game's Field beneath rests and its buttons are not found by mistake.
 */

/** The part of the page that counts now: the newest preview, else the whole page. */
export function scope(): ParentNode {
  const all = document.querySelectorAll("[data-scope]");
  return all.length ? all[all.length - 1]! : document;
}
/** Is this thing in the part that counts? */
export function inScope(el: Element | null | undefined): boolean {
  const s = scope();
  return s === document || (!!el && s.contains(el));
}
