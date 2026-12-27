"""Unit art, test batch (designer 2026-12-26): turns the generated pictures into the game's files.

Usage: python3 scripts/build-unit-art.py <folder of masters>
Masters are named <style>_<ID>.png (style = miniature, insignia, painted: transparent; insignia2, painted2:
with their own flat background, kept, laid smaller on it at 512 x 512), square.
Each is trimmed to the unit, centred on a square with a small margin, and written as
art/units/<style>/<ID>.webp at 384 x 384 (src/web/unitArt.ts packs them into the page).
"""
import os
import sys
from PIL import Image

SIDE = 384
MARGIN = 0.04
SIDE2 = 512  # Insignia 2 / Painted 2: the square with its background
FILL = 0.72  # how much of that square the picture as drawn takes (the unit about as big as Painted's)

def main(src: str) -> None:
    out_root = os.path.join(os.path.dirname(__file__), "..", "art", "units")
    for name in sorted(os.listdir(src)):
        if not name.endswith(".png") or "_" not in name:
            continue
        style, uid = name[:-4].split("_", 1)
        im = Image.open(os.path.join(src, name)).convert("RGBA")
        if style.endswith("2"):
            # Insignia 2 / Painted 2 keep their flat background. Drawn as they come the unit looked too big
            # (designer 2026-12-27), so the picture is laid smaller (FILL of the square) on its own
            # background colour, its edge blended into it; the game still cuts the whole square to the plate.
            d = os.path.join(out_root, style)
            os.makedirs(d, exist_ok=True)
            w, h = im.size
            s = min(w, h)
            im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).convert("RGB")
            inner = round(SIDE2 * FILL)
            im = im.resize((inner, inner), Image.LANCZOS)
            edge = [im.getpixel((x, y)) for x in range(inner) for y in (0, 1, inner - 2, inner - 1)]
            edge += [im.getpixel((x, y)) for y in range(inner) for x in (0, 1, inner - 2, inner - 1)]
            back = tuple(sorted(c[i] for c in edge)[len(edge) // 2] for i in range(3))
            sq = Image.new("RGB", (SIDE2, SIDE2), back)
            feather = max(4, inner // 16)
            mask = Image.new("L", (inner, inner), 0)
            px = mask.load()
            for y in range(inner):
                for x in range(inner):
                    m = min(x, y, inner - 1 - x, inner - 1 - y)
                    px[x, y] = 255 if m >= feather else int(255 * m / feather)
            off = (SIDE2 - inner) // 2
            sq.paste(im, (off, off), mask)
            sq.save(os.path.join(d, f"{uid}.webp"), "WEBP", quality=88, method=6)
            print(style, uid, os.path.getsize(os.path.join(d, f"{uid}.webp")))
            continue
        box = im.getchannel("A").point(lambda a: 255 if a > 10 else 0).getbbox()
        if box:
            im = im.crop(box)
        w, h = im.size
        side = int(max(w, h) * (1 + 2 * MARGIN))
        sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        sq.paste(im, ((side - w) // 2, (side - h) // 2))
        sq = sq.resize((SIDE, SIDE), Image.LANCZOS)
        d = os.path.join(out_root, style)
        os.makedirs(d, exist_ok=True)
        sq.save(os.path.join(d, f"{uid}.webp"), "WEBP", quality=88, method=6)
        print(style, uid, os.path.getsize(os.path.join(d, f"{uid}.webp")))

if __name__ == "__main__":
    main(sys.argv[1])
