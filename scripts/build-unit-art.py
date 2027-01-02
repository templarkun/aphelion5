"""Unit art, test batch (designer 2026-12-26): turns the generated pictures into the game's files.

Usage: python3 scripts/build-unit-art.py <folder of masters>
       python3 scripts/build-unit-art.py --glow    (only the glow maps, from the files already built)
       python3 scripts/build-unit-art.py --rekey   (takes the background out of the GPT / Labs files already built)
Masters are named <style>_<ID>.png (style = insignia, painted: transparent; insignia-gpt, insignia-labs, painted-gpt, painted-labs
(once insignia2, painted2; split 2026-12-30):
with their own flat background, kept, laid smaller on it at 512 x 512), square.
Each is trimmed to the unit, centred on a square with a small margin, and written as
art/units/<style>/<ID>.webp at 384 x 384 (src/web/unitArt.ts packs them into the page).
"""
import os
import sys
import numpy as np
from PIL import Image, ImageFilter

SIDE = 384
MARGIN = 0.04
SIDE2 = 512  # Insignia 2 / Painted 2: the square with its background
FIT = 0.655  # how much of the square the unit itself takes (its longer side)
FILL = 0.72  # how much of that square the picture as drawn takes (the unit about as big as Painted's)

HOLES = "--holes" in sys.argv  # also key big enclosed patches of the background (e.g. inside O_01's loop)


def key_background(sq: Image.Image, back: tuple, shadows: bool = True) -> Image.Image:
    """Insignia 2 / Painted 2: the flat background is made see-through, so the tile's own type colour shows behind the
    unit (designer 2026-12-27: the grey-brown backgrounds darkened every colour). Only background joined to the
    picture's edge goes; a soft shadow on it stays as a see-through dark shadow; edge pixels are un-mixed from it."""
    a = np.asarray(sq.convert("RGB")).astype(np.int32)
    b = np.array(back, dtype=np.int32)
    dist = np.sqrt(((a - b) ** 2).sum(-1))
    lum = a.sum(-1) / 3.0
    lb = max(1.0, float(b.sum()) / 3.0)
    darker = np.clip(1.0 - lum / lb, 0.0, 1.0)
    # chroma of the pixel against the background: a shadow keeps the background's hue
    scale = np.clip(lum / lb, 0.05, 1.0)[..., None]
    hue_off = np.sqrt(((a - b * scale) ** 2).sum(-1))
    cand = (dist < 26) | (shadows & (hue_off < 22) & (darker < 0.6))  # without: dark armour on a dark green background stays
    reach = np.zeros_like(cand)
    reach[0, :], reach[-1, :], reach[:, 0], reach[:, -1] = cand[0, :], cand[-1, :], cand[:, 0], cand[:, -1]
    while True:
        grown = reach.copy()
        grown[1:, :] |= reach[:-1, :]
        grown[:-1, :] |= reach[1:, :]
        grown[:, 1:] |= reach[:, :-1]
        grown[:, :-1] |= reach[:, 1:]
        grown &= cand
        if (grown == reach).all():
            break
        reach = grown
    if HOLES:
        rest = (dist < 26) & ~reach
        while rest.any():
            ys, xs = np.nonzero(rest)
            blob = np.zeros_like(rest)
            blob[ys[0], xs[0]] = True
            while True:
                g = blob.copy()
                g[1:, :] |= blob[:-1, :]
                g[:-1, :] |= blob[1:, :]
                g[:, 1:] |= blob[:, :-1]
                g[:, :-1] |= blob[:, 1:]
                g &= rest
                if (g == blob).all():
                    break
                blob = g
            rest &= ~blob
            if blob.sum() > dist.size * 0.004:
                reach |= blob
    # a ring of 2 pixels round the background for the soft edge
    ring = reach.copy()
    for _ in range(2):
        g = ring.copy()
        g[1:, :] |= ring[:-1, :]
        g[:-1, :] |= ring[1:, :]
        g[:, 1:] |= ring[:, :-1]
        g[:, :-1] |= ring[:, 1:]
        ring = g
    alpha = np.ones(dist.shape)
    soft = np.clip((dist - 10.0) / 36.0, 0.0, 1.0)
    alpha[ring] = soft[ring]
    shadow = reach & (darker > 0.04) & shadows
    alpha[shadow] = np.clip(darker[shadow] * 1.3, 0.0, 0.75)
    out = a.astype(np.float64)
    m = ring & ~shadow & (alpha > 0.02)
    am = alpha[m][:, None]
    out[m] = np.clip((a[m] - (1.0 - am) * b) / am, 0, 255)
    out[shadow] = 0.0
    alpha[reach & ~shadow & (dist < 10)] = 0.0
    rgba = np.dstack([out, alpha * 255.0]).round().clip(0, 255).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


def clean(cut: Image.Image, im: Image.Image, back: tuple) -> Image.Image:
    """After key_background: background shut in by the unit (inside a loop of lightning, between two legs) goes too, and
    so does the faint rest of an uneven background; only what touches the unit itself keeps its soft edge."""
    from scipy import ndimage  # pip install scipy

    a = np.asarray(cut).copy()
    dist = np.sqrt(((np.asarray(im.convert("RGB")).astype(np.int32) - np.array(back, dtype=np.int32)) ** 2).sum(-1))
    shut = (dist < 13) & (a[..., 3] > 0)
    lab, n = ndimage.label(ndimage.binary_erosion(shut, iterations=3))  # not the soft line between yellow and black, which has that colour too
    if n:
        big = np.flatnonzero(ndimage.sum_labels(np.ones_like(lab), lab, np.arange(1, n + 1)) > dist.size * 0.0002) + 1
        hole = ndimage.binary_dilation(ndimage.binary_dilation(np.isin(lab, big), iterations=6, mask=shut), iterations=2)
        a[hole, 3] = np.minimum(a[hole, 3], (np.clip((dist[hole] - 12.0) / 22.0, 0, 1) * 255).astype(np.uint8))
    near = ndimage.binary_dilation(ndimage.binary_opening(a[..., 3] > 200, iterations=1), iterations=5)
    a[~near, 3] = 0
    return Image.fromarray(a, "RGBA")


def edge_colour(im: Image.Image) -> tuple:
    a = np.asarray(im.convert("RGB"))
    e = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    return tuple(int(v) for v in np.median(e, axis=0))


GLOW = 192  # an Energy Gyro's glow map: small, it is soft light


def glow_map(im: Image.Image, uid: str) -> Image.Image:
    """Where the energy is in an Energy Gyro's picture (src/web/gemGlow.ts): red = the energy itself, green = its
    near light, blue = its far light. Found by colour: bright and strongly yellow, red or blue (or the white-hot
    light inside such a place); dull paint such as hazard stripes, and everything outside the sphere, is left out."""
    a = np.asarray(im.convert("RGBA").resize((GLOW * 2, GLOW * 2), Image.LANCZOS)).astype(np.float64) / 255.0
    r, g, b, al = (a[..., i] for i in range(4))
    ramp = lambda v, lo, hi: np.clip((v - lo) / (hi - lo), 0.0, 1.0)
    n = int(uid[3])
    if n <= 4:
        e = ramp(np.minimum(r, g * 1.15) - b, 0.28, 0.6) * ramp(g, 0.5, 0.75)
    elif n <= 6:
        e = ramp(r - np.maximum(b, g * 0.75), 0.3, 0.6) * ramp(r, 0.55, 0.85)
    else:
        e = ramp(b - r, 0.25, 0.55) * ramp(b, 0.6, 0.9)
    lum = np.minimum(np.minimum(r, g), b)
    blur = lambda m, s: np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s)), dtype=np.float64) / 255.0
    white = ramp(lum, 0.7, 0.95) * ramp(blur(e, 7), 0.45, 0.75)
    core = np.clip(e + white, 0, 1) * al
    near = np.clip(blur(core, 5) * 1.25, 0, 1)
    far = np.clip(blur(core, 15) * 1.5, 0, 1)
    # on the sphere's own shell only a little of that light: its plates and the dark cells stay dark, or nobody can count them
    shell = 1.0 - 0.62 * al * (1.0 - np.clip(blur(core, 1.5) * 1.6, 0, 1))
    near, far = near * shell, far * shell
    # nothing may be cut off at the edge of the square
    y, x = np.mgrid[0 : GLOW * 2, 0 : GLOW * 2]
    edge = np.minimum(np.minimum(x, y), np.minimum(GLOW * 2 - 1 - x, GLOW * 2 - 1 - y))
    fade = np.clip(edge / 22.0, 0, 1)
    out = np.dstack([blur(core, 0.8), near * fade, far * fade])
    return Image.fromarray((out * 255).round().astype(np.uint8), "RGB").resize((GLOW, GLOW), Image.LANCZOS)


def save_glow(path: str, style: str, uid: str) -> None:
    if len(uid) != 4 or not uid.startswith("G_0"):
        return
    d = os.path.join(os.path.dirname(__file__), "..", "art", "glow", style)
    os.makedirs(d, exist_ok=True)
    out = os.path.join(d, f"{uid}.webp")
    glow_map(Image.open(path), uid).save(out, "WEBP", quality=80, method=6)
    print("glow", style, uid, os.path.getsize(out))


def glows() -> None:
    root = os.path.join(os.path.dirname(__file__), "..", "art", "units")
    for style in sorted(os.listdir(root)):
        d = os.path.join(root, style)
        if os.path.isdir(d):
            for name in sorted(os.listdir(d)):
                save_glow(os.path.join(d, name), style, name[:-5])


def rekey() -> None:
    root = os.path.join(os.path.dirname(__file__), "..", "art", "units")
    for style in ("insignia-gpt", "insignia-labs", "painted-gpt", "painted-labs"):
        d = os.path.join(root, style)
        for name in sorted(os.listdir(d)):
            path = os.path.join(d, name)
            im = Image.open(path)
            if im.mode == "RGBA" and im.getchannel("A").getextrema()[0] < 255:
                continue  # already keyed
            key_background(im, edge_colour(im)).save(path, "WEBP", quality=88, method=6)
            print(style, name, os.path.getsize(path))


def main(src: str) -> None:
    out_root = os.path.join(os.path.dirname(__file__), "..", "art", "units")
    for name in sorted(os.listdir(src)):
        if not name.endswith(".png") or "_" not in name:
            continue
        style, uid = name[:-4].split("_", 1)
        im = Image.open(os.path.join(src, name)).convert("RGBA")
        if style.endswith(("-gpt", "-labs")):
            # Insignia 2 / Painted 2 keep their flat background. Drawn as they come the unit looked too big
            # (designer 2026-12-27), so the picture is laid smaller (FILL of the square) on its own
            # background colour, its edge blended into it; the game still cuts the whole square to the plate.
            d = os.path.join(out_root, style)
            os.makedirs(d, exist_ok=True)
            w, h = im.size
            s = min(w, h)
            im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).convert("RGB")
            # Since 2027-01-02 the background goes first, at twice the size, and the unit itself is then fitted to FIT of the
            # square: nothing that comes near the picture's edge is faded, and every unit is about equally big.
            im = im.resize((SIDE2 * 2, SIDE2 * 2), Image.LANCZOS)
            cut = clean(key_background(im, edge_colour(im), shadows=False), im, edge_colour(im))
            box = cut.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox() or (0, 0, *cut.size)
            cut = cut.crop(box)
            k = SIDE2 * FIT / max(cut.size)
            cut = cut.convert("RGBa").resize((max(1, round(cut.width * k)), max(1, round(cut.height * k))), Image.LANCZOS).convert("RGBA")
            sq = Image.new("RGBA", (SIDE2, SIDE2), (0, 0, 0, 0))
            sq.paste(cut, ((SIDE2 - cut.width) // 2, (SIDE2 - cut.height) // 2))
            sq.save(os.path.join(d, f"{uid}.webp"), "WEBP", quality=88, method=6)
            print(style, uid, os.path.getsize(os.path.join(d, f"{uid}.webp")))
            save_glow(os.path.join(d, f"{uid}.webp"), style, uid)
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
        save_glow(os.path.join(d, f"{uid}.webp"), style, uid)


if __name__ == "__main__":
    sys.argv = [a for a in sys.argv if a != "--holes"]
    if sys.argv[1] == "--rekey":
        rekey()
    elif sys.argv[1] == "--glow":
        glows()
    else:
        main(sys.argv[1])
