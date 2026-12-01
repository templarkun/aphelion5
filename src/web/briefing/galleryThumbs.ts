/**
 * The Animations gallery's preview pictures (art/gallery/<item id>-<n>.webp, made from the real films
 * by `npm run build:gallery`, scripts/build-gallery.mjs), packed into the page.
 */

const files = import.meta.glob("../../../art/gallery/*.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>;

const byId = new Map<string, string[]>();
for (const [path, src] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
  const m = /([^/]+)-(\d+)\.webp$/.exec(path);
  if (!m) continue;
  const list = byId.get(m[1]!) ?? [];
  list[Number(m[2]) - 1] = src;
  byId.set(m[1]!, list);
}

/** The pictures of one gallery item, in order (none yet: an empty list). */
export function thumbsOf(id: string): string[] {
  return (byId.get(id) ?? []).filter(Boolean);
}
