"""Turn the approved capybara GIFs and fence PNG into cropped WebP frames.

Sources stay outside the repo. Only the WebP files this writes are imported
by the game, so the heavy GIFs never enter the production bundle.
"""

from __future__ import annotations

import json
import os
from collections import deque

from pathlib import Path

from PIL import Image, ImageSequence

_HERE = Path(__file__).resolve().parent
_REPO_ROOT = _HERE.parents[2]
SRC = Path(os.environ.get("CAPY_SOURCES_DIR", _HERE.parent / "capy-sources"))
OUT = Path(
    os.environ.get(
        "CAPY_WEBP_OUT",
        _REPO_ROOT / "artifacts" / "bank-game" / "src" / "assets" / "capy",
    )
)

CLIPS = {
    "idle": "capy-idle.gif",
    "walk": "capy-walk.gif",
    "eat": "capy-eat.gif",
    "drink": "capy-drink.gif",
}

# Ear-to-feet span of the profile walk's neutral frame. Other clips match it.
WALK_REF_SPAN = 410


def gif_path(filename: str) -> str:
    path = SRC / filename
    if not path.is_file():
        raise FileNotFoundError(path)
    return str(path)


def fence_path() -> str:
    path = SRC / "capy-fence.png"
    if not path.is_file():
        raise FileNotFoundError(path)
    return str(path)


def compose_gif(path: str) -> tuple[list[Image.Image], tuple[int, int, int]]:
    im = Image.open(path)
    trans = im.info.get("transparency")
    palette = im.getpalette() or []
    matte = tuple(palette[trans * 3 : trans * 3 + 3]) if trans is not None else (0, 0, 0)
    frames: list[Image.Image] = []
    for index in range(im.n_frames):
        im.seek(index)
        rgba = im.convert("RGBA")
        if trans is not None and im.mode == "P":
            indexed = list(im.getdata())
            pixels = list(rgba.getdata())
            rgba.putdata(
                [
                    (r, g, b, 0) if src == trans else (r, g, b, 255)
                    for src, (r, g, b, _a) in zip(indexed, pixels)
                ]
            )
        frames.append(despill(rgba, matte))
    return frames, matte  # type: ignore[return-value]


def despill(im: Image.Image, matte: tuple[int, int, int], thresh: int = 52) -> Image.Image:
    """Peel matte-colored pixels that only exist because the GIF edge was blended."""
    px = im.load()
    w, h = im.size
    for _ in range(2):
        clear: list[tuple[int, int]] = []
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a < 16:
                    continue
                if min(
                    abs(r - matte[0]),
                    abs(g - matte[1]),
                    abs(b - matte[2]),
                ) > thresh and (abs(r - matte[0]) + abs(g - matte[1]) + abs(b - matte[2])) > thresh * 3:
                    continue
                edge = False
                for ny in (y - 1, y, y + 1):
                    if edge or ny < 0 or ny >= h:
                        continue
                    for nx in (x - 1, x, x + 1):
                        if nx < 0 or nx >= w:
                            continue
                        if px[nx, ny][3] < 16:
                            edge = True
                            break
                if edge and abs(r - matte[0]) + abs(g - matte[1]) + abs(b - matte[2]) <= thresh * 3:
                    clear.append((x, y))
        for x, y in clear:
            r, g, b, _a = px[x, y]
            px[x, y] = (r, g, b, 0)
    return im


def animal_box(im: Image.Image) -> tuple[int, int, int, int]:
    """Opaque bbox of the capybara, ignoring a prop separated by an empty column gap."""
    px = im.load()
    w, h = im.size
    cols = []
    for x in range(w):
        if any(px[x, y][3] >= 32 for y in range(h)):
            cols.append(x)
    if not cols:
        box = im.getbbox()
        return box if box else (0, 0, 1, 1)
    groups: list[list[int]] = [[cols[0]]]
    for x in cols[1:]:
        if x - groups[-1][-1] > 8:
            groups.append([x])
        else:
            groups[-1].append(x)
    # The animal is the widest group. Props (apple, juice) are narrower.
    group = max(groups, key=len)
    x0, x1 = group[0], group[-1]
    ys = [
        y
        for y in range(h)
        for x in range(x0, x1 + 1)
        if px[x, y][3] >= 32
    ]
    return (x0, min(ys), x1 + 1, max(ys) + 1)


def scale_frame(im: Image.Image, factor: float) -> tuple[Image.Image, tuple[float, float]]:
    resized = im.resize(
        (max(1, round(im.width * factor)), max(1, round(im.height * factor))),
        Image.Resampling.LANCZOS,
    )
    # Re-measure on the scaled frame so the anchor matches the pixels we save.
    scaled_box = animal_box(resized)
    anchor = (
        (scaled_box[0] + scaled_box[2]) / 2,
        float(scaled_box[3] - 1),
    )
    return resized, anchor


def export_clip(name: str, uid: str) -> dict:
    frames, _matte = compose_gif(gif_path(uid))
    durations = []
    im = Image.open(gif_path(uid))
    for index in range(im.n_frames):
        im.seek(index)
        durations.append(int(im.info.get("duration") or 180))
    # One scale for the whole clip, taken from the neutral first frame,
    # so a dipped head does not enlarge the body.
    neutral_span = max(1, animal_box(frames[0])[3] - animal_box(frames[0])[1])
    factor = WALK_REF_SPAN / neutral_span
    scaled = [scale_frame(frame, factor) for frame in frames]
    anchors = [anchor for _frame, anchor in scaled]
    images = [frame for frame, _anchor in scaled]
    ax = round(sum(a[0] for a in anchors) / len(anchors))
    ay = round(sum(a[1] for a in anchors) / len(anchors))
    min_x = min(int(a[0] - ax) for a in anchors)  # unused, keep paste math below
    del min_x
    pad = 4
    left = min(int(round(a[0])) - ax for a in anchors)
    # Place every frame so its own anchor lands on (ax_canvas, ay_canvas).
    placements = []
    for image, anchor in scaled:
        ox = round(ax - anchor[0])
        oy = round(ay - anchor[1])
        placements.append((image, ox, oy))
    min_ox = min(ox for _im, ox, oy in placements)
    min_oy = min(oy for _im, ox, oy in placements)
    max_r = max(ox + image.width for image, ox, oy in placements)
    max_b = max(oy + image.height for image, ox, oy in placements)
    canvas_w = max_r - min_ox + pad * 2
    canvas_h = max_b - min_oy + pad * 2
    anchor_x = ax - min_ox + pad
    anchor_y = ay - min_oy + pad
    files = []
    for index, (image, ox, oy) in enumerate(placements):
        canvas = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
        canvas.paste(image, (ox - min_ox + pad, oy - min_oy + pad), image)
        file_name = f"{name}-{index}.webp"
        dest = os.path.join(OUT, file_name)
        canvas.save(dest, "WEBP", quality=90, method=6, exact=True)
        files.append(
            {
                "file": file_name,
                "bytes": os.path.getsize(dest),
            }
        )
    return {
        "frames": files,
        "durationMs": durations,
        "width": canvas_w,
        "height": canvas_h,
        "anchorX": anchor_x,
        "anchorY": anchor_y,
        "sourceBytes": os.path.getsize(gif_path(uid)),
    }


def flood_hole(im: Image.Image) -> tuple[int, int, int, int]:
    px = im.load()
    w, h = im.size
    sx, sy = w // 2, h // 2
    if px[sx, sy][3] >= 16:
        raise RuntimeError("fence center is not the open yard")
    seen = bytearray(w * h)
    q: deque[tuple[int, int]] = deque([(sx, sy)])
    seen[sy * w + sx] = 1
    minx, miny, maxx, maxy = sx, sy, sx, sy
    while q:
        x, y = q.popleft()
        if x < minx:
            minx = x
        if y < miny:
            miny = y
        if x > maxx:
            maxx = x
        if y > maxy:
            maxy = y
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if nx < 0 or ny < 0 or nx >= w or ny >= h:
                continue
            i = ny * w + nx
            if seen[i] or px[nx, ny][3] >= 16:
                continue
            seen[i] = 1
            q.append((nx, ny))
    return minx, miny, maxx, maxy


def export_fence() -> dict:
    src = fence_path()
    im = Image.open(src).convert("RGBA")
    # Drop the faint matte so the crop is the fence, not a 1px halo at the canvas edge.
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            if px[x, y][3] < 24:
                px[x, y] = (0, 0, 0, 0)
    bb = im.getbbox()
    if not bb:
        raise RuntimeError("empty fence")
    pad = 2
    crop = (
        max(0, bb[0] - pad),
        max(0, bb[1] - pad),
        min(im.width, bb[2] + pad),
        min(im.height, bb[3] + pad),
    )
    cropped = im.crop(crop)
    # Stone tips: pale pixels.
    px = cropped.load()
    w, h = cropped.size
    tips = {"left": None, "right": None, "top": None, "bottom": None}
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 40 or not (r > 190 and g > 165 and b > 130):
                continue
            if tips["left"] is None or x < tips["left"][0]:
                tips["left"] = (x, y)
            if tips["right"] is None or x > tips["right"][0]:
                tips["right"] = (x, y)
            if tips["top"] is None or y < tips["top"][1]:
                tips["top"] = (x, y)
            if tips["bottom"] is None or y > tips["bottom"][1]:
                tips["bottom"] = (x, y)
    left, right = tips["left"], tips["right"]
    top, bottom = tips["top"], tips["bottom"]
    assert left and right and top and bottom
    anchor_x = (left[0] + right[0]) / 2
    anchor_y = (top[1] + bottom[1]) / 2
    split_y = (left[1] + right[1]) / 2
    hole = flood_hole(cropped)
    dest = os.path.join(OUT, "fence.webp")
    cropped.save(dest, "WEBP", quality=90, method=6, exact=True)
    return {
        "file": "fence.webp",
        "bytes": os.path.getsize(dest),
        "sourceBytes": os.path.getsize(src),
        "width": cropped.width,
        "height": cropped.height,
        "anchorX": round(anchor_x, 2),
        "anchorY": round(anchor_y, 2),
        "splitY": round(split_y, 2),
        "stoneLeft": left,
        "stoneRight": right,
        "stoneTop": top,
        "stoneBottom": bottom,
        "stoneWidth": right[0] - left[0],
        "stoneHeight": bottom[1] - top[1],
        "hole": hole,
    }


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    report = {"clips": {}, "fence": export_fence()}
    for name, filename in CLIPS.items():
        report["clips"][name] = export_clip(name, filename)
        print(name, report["clips"][name]["width"], report["clips"][name]["height"], "anchor", report["clips"][name]["anchorX"], report["clips"][name]["anchorY"], "src", report["clips"][name]["sourceBytes"], "out", sum(f["bytes"] for f in report["clips"][name]["frames"]))
    print("fence", json.dumps(report["fence"]))
    with open(os.path.join(os.path.dirname(__file__), "capy-asset-manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2)


if __name__ == "__main__":
    main()
