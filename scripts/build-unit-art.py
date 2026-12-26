"""Unit art, test batch (designer 2026-12-26): turns the generated pictures into the game's files.

Usage: python3 scripts/build-unit-art.py <folder of masters>
Masters are named <style>_<ID>.png (style = miniature, insignia, painted), 1024 x 1024, transparent.
Each is trimmed to the unit, centred on a square with a small margin, and written as
art/units/<style>/<ID>.webp at 384 x 384 (src/web/unitArt.ts packs them into the page).
"""
import os
import sys
from PIL import Image

SIDE = 384
MARGIN = 0.04

def main(src: str) -> None:
    out_root = os.path.join(os.path.dirname(__file__), "..", "art", "units")
    for name in sorted(os.listdir(src)):
        if not name.endswith(".png") or "_" not in name:
            continue
        style, uid = name[:-4].split("_", 1)
        im = Image.open(os.path.join(src, name)).convert("RGBA")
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
