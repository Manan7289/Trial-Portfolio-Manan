"""Extract derived CadastraAI and Depth Wizard assets for the portfolio.

CadastraAI: crops the aligned panels (image, ground truth, E1 hackathon, E4 new best) out of the report figures
results/figures/{inria,uavid}_5_examples.png (written by ml/report.py). Masks are snapped to their exact palette and
saved as lossless PNG. Error maps (TP / FP / FN) are computed from those masks, which are the figure's downsampled
renders of the model outputs, not the full-resolution evaluation.

Depth Wizard: converts weights/test_samples.npz (16 GAMUS test tiles saved by the run in weights/results.json) into
RGB images, height grids (uint16 centimetres, downsampled) and colour-mapped previews.

Usage:  python -I scripts/extract/extract_vision.py <cadstrai> <depth-wizard> <public-dir>
"""
import json
import os
import struct
import sys

import numpy as np
from PIL import Image

CAD, DW, PUB = sys.argv[1], sys.argv[2], sys.argv[3]
OUT_C = os.path.join(PUB, "work", "cadastraai")
OUT_D = os.path.join(PUB, "work", "depth-wizard")
OUT_DATA = os.path.join(PUB, "data")
for p in (OUT_C, OUT_D, OUT_DATA):
    os.makedirs(p, exist_ok=True)


def runs(mask_1d):
    """Return [start, end) runs where mask is True."""
    out, start = [], None
    for i, v in enumerate(mask_1d):
        if v and start is None:
            start = i
        elif not v and start is not None:
            out.append((start, i))
            start = None
    if start is not None:
        out.append((start, len(mask_1d)))
    return out


def panels(img):
    """Find the panel grid: columns and rows that are not the figure's near-white background."""
    a = np.asarray(img.convert("RGB")).astype(int)
    content = (np.abs(a - a[2, 2]).sum(axis=2) > 24)
    cols = [r for r in runs(content.mean(axis=0) > 0.5) if r[1] - r[0] > 100]
    rows = [r for r in runs(content.mean(axis=1) > 0.5) if r[1] - r[0] > 100]
    return cols, rows


def inset(box, k=2):
    (x0, x1), (y0, y1) = box
    return (x0 + k, y0 + k, x1 - k, y1 - k)


# UAVid class palette (official)
UAVID = [
    ("Clutter", (0, 0, 0)),
    ("Building", (128, 0, 0)),
    ("Road", (128, 64, 128)),
    ("Tree", (0, 128, 0)),
    ("Low vegetation", (128, 128, 0)),
    ("Moving car", (64, 0, 128)),
    ("Static car", (192, 0, 192)),
    ("Human", (64, 64, 0)),
]


def snap(arr, palette):
    """Index of the nearest palette colour for every pixel."""
    pal = np.array([c for _, c in palette], dtype=int)
    d = ((arr[:, :, None, :].astype(int) - pal[None, None, :, :]) ** 2).sum(axis=3)
    return d.argmin(axis=2).astype(np.uint8)


def save_indexed(idx, palette, path):
    im = Image.fromarray(idx, mode="P")
    flat = []
    for _, c in palette:
        flat += list(c)
    im.putpalette(flat + [0] * (768 - len(flat)))
    im.save(path, optimize=True)


manifest = {"cadastraai": {}, "depth_wizard": {}}

# ---------------------------------------------------------------- CadastraAI: Inria buildings
src = os.path.join(CAD, "results", "figures", "inria_5_examples.png")
img = Image.open(src).convert("RGB")
cols, rows = panels(img)
assert len(cols) == 4, cols
samples = []
for ri, rr in enumerate(rows):
    names = ["image", "gt", "e1", "e4"]
    crops = {n: img.crop(inset((cols[ci], rr))) for ci, n in enumerate(names)}
    size = crops["image"].size
    base = f"inria-{ri + 1}"
    crops["image"].save(os.path.join(OUT_C, f"{base}-image.webp"), quality=88, method=6)
    masks = {}
    for n in ("gt", "e1", "e4"):
        m = np.asarray(crops[n].convert("L").resize(size)) > 127
        masks[n] = m
        Image.fromarray((m * 255).astype(np.uint8)).convert("1").save(os.path.join(OUT_C, f"{base}-{n}.png"), optimize=True)
        # transparent overlay of the same mask, for drawing over the image
        ov = np.zeros((*m.shape, 4), np.uint8)
        ov[m] = (224, 136, 94, 215)
        Image.fromarray(ov, "RGBA").save(os.path.join(OUT_C, f"{base}-{n}-overlay.png"), optimize=True)
    stats = {}
    for n in ("e1", "e4"):
        tp = masks[n] & masks["gt"]
        fp = masks[n] & ~masks["gt"]
        fn = ~masks[n] & masks["gt"]
        # error map: 0 background, 1 true positive, 2 false positive, 3 false negative
        err = np.zeros(masks["gt"].shape, np.uint8)
        err[tp] = 1
        err[fp] = 2
        err[fn] = 3
        save_indexed(
            err,
            [("tn", (0, 0, 0)), ("tp", (241, 239, 231)), ("fp", (224, 136, 94)), ("fn", (99, 123, 105))],
            os.path.join(OUT_C, f"{base}-{n}-error.png"),
        )
        union = (tp | fp | fn).sum()
        stats[n] = {
            "iou_this_crop": round(float(tp.sum() / union), 3) if union else None,
            "fp_px": int(fp.sum()),
            "fn_px": int(fn.sum()),
        }
    samples.append({"id": base, "size": list(size), "stats": stats})
manifest["cadastraai"]["inria"] = {
    "source": "cadstrai: results/figures/inria_5_examples.png (ml/report.py), Inria held-out test tiles",
    "note": "Crops of the report figure; masks are the figure's downsampled renders. Per-crop IoU is computed on these crops only and is not the test-set metric.",
    "samples": samples,
}

# ---------------------------------------------------------------- CadastraAI: UAVid 8 classes
src = os.path.join(CAD, "results", "figures", "uavid_5_examples.png")
img = Image.open(src).convert("RGB")
cols, rows = panels(img)
assert len(cols) == 4, cols
samples = []
for ri, rr in enumerate(rows):
    names = ["image", "gt", "e1", "e4"]
    crops = {n: img.crop(inset((cols[ci], rr))) for ci, n in enumerate(names)}
    size = crops["image"].size
    base = f"uavid-{ri + 1}"
    crops["image"].save(os.path.join(OUT_C, f"{base}-image.webp"), quality=88, method=6)
    idx = {}
    for n in ("gt", "e1", "e4"):
        a = np.asarray(crops[n].resize(size, Image.NEAREST))
        idx[n] = snap(a, UAVID)
        save_indexed(idx[n], UAVID, os.path.join(OUT_C, f"{base}-{n}.png"))
    shares = {
        n: {UAVID[k][0]: round(float((idx[n] == k).mean()), 4) for k in range(len(UAVID))} for n in ("gt", "e1", "e4")
    }
    agree = {n: round(float((idx[n] == idx["gt"]).mean()), 3) for n in ("e1", "e4")}
    for n in ("e1", "e4"):
        wrong = (idx[n] != idx["gt"]).astype(np.uint8)
        save_indexed(wrong, [("agree", (0, 0, 0)), ("disagree", (224, 136, 94))], os.path.join(OUT_C, f"{base}-{n}-error.png"))
    samples.append({"id": base, "size": list(size), "class_share": shares, "pixel_agreement_this_crop": agree})
manifest["cadastraai"]["uavid"] = {
    "source": "cadstrai: results/figures/uavid_5_examples.png (ml/report.py), UAVid official test split",
    "note": "Class layers are recovered from the figure's colour masks by exact palette snapping. Shares are of this crop's pixels, not test-set metrics.",
    "classes": [{"name": n, "rgb": list(c)} for n, c in UAVID],
    "samples": samples,
}

# ---------------------------------------------------------------- Depth Wizard
z = np.load(os.path.join(DW, "weights", "test_samples.npz"), allow_pickle=False)
res = json.load(open(os.path.join(DW, "weights", "results.json"), encoding="utf-8"))
GRID = 128


def colormap(h, vmax):
    """Warm sequential ramp (ink -> sage -> ivory -> orange) for heights 0..vmax metres."""
    stops = np.array([[28, 34, 32], [99, 123, 105], [241, 239, 231], [224, 136, 94], [168, 65, 40]], float)
    t = np.clip(np.nan_to_num(h) / vmax, 0, 1) * (len(stops) - 1)
    i = np.minimum(t.astype(int), len(stops) - 2)
    f = (t - i)[..., None]
    return (stops[i] * (1 - f) + stops[i + 1] * f).astype(np.uint8)


tiles = []
for k, tid in enumerate(z["ids"]):
    rgb, gt, pred = z["rgb"][k], z["gt"][k], z["pred"][k]
    valid = np.isfinite(gt)
    err = np.abs(pred - gt)
    mae = float(np.nanmean(err[valid]))
    tiles.append((k, str(tid), mae, float(np.nanpercentile(gt, 99))))

# keep tiles with real relief, a spread of errors
tiles = [t for t in tiles if t[3] > 8]
tiles.sort(key=lambda t: t[2])
pick = [tiles[0], tiles[len(tiles) // 3], tiles[2 * len(tiles) // 3], tiles[-1]] if len(tiles) >= 4 else tiles
out_tiles = []
for k, tid, mae, p99 in pick:
    rgb, gt, pred = z["rgb"][k], z["gt"][k], z["pred"][k]
    vmax = float(np.ceil(max(np.nanpercentile(gt, 99.5), np.nanpercentile(pred, 99.5))))
    Image.fromarray(rgb).save(os.path.join(OUT_D, f"{tid}-rgb.webp"), quality=90, method=6)
    Image.fromarray(colormap(gt, vmax)).save(os.path.join(OUT_D, f"{tid}-lidar.webp"), quality=90, method=6)
    Image.fromarray(colormap(pred, vmax)).save(os.path.join(OUT_D, f"{tid}-pred.webp"), quality=90, method=6)
    err = np.abs(pred - gt)
    Image.fromarray(colormap(err, 10.0)).save(os.path.join(OUT_D, f"{tid}-abserr.webp"), quality=90, method=6)
    # Height grids for the 3D view: block mean to GRID x GRID, centimetres, uint16 little-endian; 65535 = no data
    def grid(a):
        s = a.shape[0] // GRID
        b = a[: GRID * s, : GRID * s].reshape(GRID, s, GRID, s)
        m = np.nanmean(b, axis=(1, 3))
        cm = np.where(np.isfinite(m), np.clip(np.round(m * 100), 0, 65534), 65535).astype("<u2")
        return cm.tobytes()

    with open(os.path.join(OUT_D, f"{tid}-heights.bin"), "wb") as f:
        f.write(struct.pack("<HH", GRID, GRID))
        f.write(grid(gt))
        f.write(grid(pred))
    valid = np.isfinite(gt)
    out_tiles.append(
        {
            "id": tid,
            "city": tid.split("_")[0],
            "px": int(rgb.shape[0]),
            "gsd_m": 0.66,
            "vmax_m": vmax,
            "mae_m_this_tile": round(mae, 2),
            "rmse_m_this_tile": round(float(np.sqrt(np.nanmean((pred - gt)[valid] ** 2))), 2),
            "max_height_lidar_m": round(float(np.nanmax(gt)), 1),
            "max_height_pred_m": round(float(np.nanmax(pred)), 1),
        }
    )

t = res["test"]["pooled"]
manifest["depth_wizard"] = {
    "source": "depth-wizard: weights/test_samples.npz and weights/results.json",
    "run": {
        "name": res["cfg"]["name"],
        "backbone": res["cfg"]["model"],
        "train_tiles": res["n_train"],
        "train_cities": res["train_cities"],
        "test_tiles": res["test"]["n_tiles"],
        "test_mae_m": round(t["mae"], 2),
        "test_rmse_m": round(t["rmse"], 2),
        "test_corr": round(t["corr"], 3),
        "zero_baseline_mae_m": round(res["test_baselines"]["zero"]["mae"], 2),
    },
    "note": "Samples saved by this run, not by the headline run (v3a_base). The heights grid is a 4x4 block mean at 128x128 (about 2.6 m cells). Heights are above-ground (LiDAR AGL), metres.",
    "grid": GRID,
    "tiles": out_tiles,
}

with open(os.path.join(OUT_DATA, "vision-manifest.json"), "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=1)
print(json.dumps(manifest, indent=1)[:3000])
