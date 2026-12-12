"""Extract slim, derived data from the private dronecore repository for the portfolio.

Reads signed result records (results/*.json) and writes small JSON files to public/data/dronecore/.
No source code is copied. Every output keeps the record's provenance (commit, tier, signed time).

Usage:  python -I scripts/extract/extract_dronecore.py D:/Dronecore public/data/dronecore
"""
import glob
import json
import os
import re
import sys
from collections import defaultdict

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

DEMOS = {
    "demo-1-complete-flight": "Complete flight",
    "demo-2-urban-3d": "Unmapped obstacles",
    "demo-4-wildlife": "Moving objects",
    "demo-5b-comms-loss": "Link lost",
    "demo-5c-compass": "Compass failure",
    "demo-5e-lidar-failure": "Rangefinder failure",
    "demo-5h-landing-blocked": "Landing pad blocked",
    "demo-0-preflight-refusal": "Preflight refusal",
}


def r(v, n=2):
    if v is None:
        return None
    if isinstance(v, (list, tuple)):
        return [r(x, n) for x in v]
    return round(float(v), n)


def write(name, obj):
    path = os.path.join(OUT, name)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, separators=(",", ":"), ensure_ascii=False)
    print(f"wrote {path} ({os.path.getsize(path)} bytes)")


def provenance(rec, src):
    rc = rec.get("record", {})
    return {
        "source": src.replace("\\", "/"),
        "tier": rc.get("tier"),
        "commit": rc.get("commit"),
        "signed_utc": rc.get("signed_utc"),
    }


# ---------------------------------------------------------------- SITL missions
sitl_dir = os.path.join(SRC, "results", "sitl_autonomy")
summary = defaultdict(lambda: {"runs": 0, "passed": 0})
missions = []
for demo, title in DEMOS.items():
    for ap in ("ardupilot", "px4"):
        files = sorted(glob.glob(os.path.join(sitl_dir, f"{demo}-{ap}-*.json")))
        for f in files:
            d = json.load(open(f, encoding="utf-8"))
            s = summary[(demo, ap)]
            s["runs"] += 1
            s["passed"] += 1 if d.get("pass") else 0
        if not files:
            continue
        # Run 1 of each lane is published as a replay.
        d = json.load(open(files[0], encoding="utf-8"))
        log = d["log"]
        modes = sorted({e["mode"] for e in log})
        m = d["metrics"]
        mission = {
            "id": f"{demo}-{ap}",
            "demo": demo,
            "title": title,
            "autopilot": "ArduCopter" if ap == "ardupilot" else "PX4",
            "firmware": d.get("firmware"),
            "run": d.get("run"),
            "expected": d.get("expected"),
            "pass": d.get("pass"),
            "why": d.get("why"),
            "provenance": provenance(d, os.path.relpath(files[0], SRC)),
            "frame": "local ENU metres from the take-off point (x east, y north, z up)",
            "sample_note": "navigator log, about 1 sample per second; playback interpolates linearly between samples",
            "metrics": {
                "duration_s": m.get("duration_s"),
                "outcome": m.get("outcome"),
                "recovery": m.get("recovery"),
                "landed_at": m.get("landed_at"),
                "landing_error_m": m.get("landing_error_m"),
                "est_err_rms_m": m.get("est_err_rms_m"),
                "min_obstacle_clearance_m": m.get("min_obstacle_clearance_m"),
                "collisions": len(m.get("collisions") or []),
                "replans": m.get("replans"),
                "decisions": m.get("decisions"),
                "fault_responses": m.get("fault_responses"),
                "sensor_failures": m.get("sensor_failures"),
                "nav_tick_ms_p99": r(d.get("nav_tick_ms_p99"), 1),
            },
            "landing": d.get("landing"),
            "modes": modes,
            # columns: t, mode index, true pos (sim), estimated pos, desired pos, est sigma, conf, gnss_ok, failed
            "fields": ["t", "mode", "pos", "est", "des", "sigma", "conf", "gnss_ok", "failed", "recovery"],
            "samples": [
                [
                    r(e["t"], 2),
                    modes.index(e["mode"]),
                    r(e.get("pos")),
                    r(e.get("est_pos")),
                    r(e.get("des_pos")),
                    r(e.get("est_sigma"), 2),
                    e.get("conf"),
                    e.get("gnss_ok"),
                    e.get("failed"),
                    e.get("recovery"),
                ]
                for e in log
            ],
            "events": [[r(t, 2), text] for t, text in d.get("events", [])],
            "decisions": [{"t": r(x["t"], 2), "kind": x["kind"], "summary": x["summary"]} for x in d.get("decisions", [])],
            "health": d.get("health", []),
            "preflight": [{"check": p["check"], "ok": p["ok"], "detail": p["detail"]} for p in d.get("preflight", [])],
            "autopilot_modes": m.get("autopilot_modes"),
        }
        missions.append({k: mission[k] for k in ("id", "demo", "title", "autopilot")})
        write(f"mission-{demo}-{ap}.json", mission)

write(
    "sitl-summary.json",
    {
        "note": "Every signed SITL demonstration record in results/sitl_autonomy (3 runs per demonstration per autopilot).",
        "rows": [
            {"demo": demo, "title": DEMOS[demo], "autopilot": ap, **v}
            for (demo, ap), v in sorted(summary.items())
        ],
        "missions": missions,
    },
)

# ---------------------------------------------------------------- GNSS-denied
g7 = os.path.join(SRC, "results", "g7")
conditions = []
for f in sorted(glob.glob(os.path.join(g7, "a72_*.json"))):
    d = json.load(open(f, encoding="utf-8"))
    rows = d.get("rows", [])
    conditions.append(
        {
            "row": d.get("row"),
            "passed": sum(1 for x in rows if x.get("pass")),
            "n": len(rows),
            "pass": d.get("pass"),
            "provenance": provenance(d, os.path.relpath(f, SRC)),
        }
    )

long_runs = []
for name, label in (
    ("a73_long_nofixes.json", "doc 43: centre-only flow de-rotation"),
    ("a83_long_nofixes.json", "doc 44: full-image de-rotation (derotate_full)"),
):
    f = os.path.join(g7, name)
    if not os.path.exists(f):
        continue
    d = json.load(open(f, encoding="utf-8"))
    long_runs.append(
        {
            "label": label,
            "row": d.get("row"),
            "provenance": provenance(d, os.path.relpath(f, SRC)),
            "rows": [
                {
                    "seed": x.get("seed"),
                    "distance_m": x.get("distance_m"),
                    "final_err_m": r(x.get("final_err_m"), 1),
                    "final_err_pct": r(x.get("final_err_pct"), 2),
                    "inside_3sigma_2d": r(x.get("inside_3sigma_2d"), 4),
                    "final_sigma_xy_m": r(x.get("final_sigma_xy_m"), 1),
                }
                for x in d.get("rows", [])
            ],
        }
    )


def leg(name):
    f = os.path.join(g7, name)
    if not os.path.exists(f):
        return None
    d = json.load(open(f, encoding="utf-8"))
    trials = []
    for t in d.get("trials", []):
        fields = t.get("trace_fields", [])
        keep = ["t", "x", "err_m", "sigma3_m", "map_fixes", "flow_fused", "gate_ok"]
        idx = [fields.index(k) for k in keep if k in fields]
        trials.append(
            {
                "trial": t.get("trial"),
                "pass": t.get("pass"),
                "flight_s": t.get("flight_s"),
                "flown_m": t.get("flown_m"),
                "map_fixes": t.get("map_fixes"),
                "nav_err_max_m": t.get("nav_err_max_m"),
                "inside_3sigma_before_land_request": t.get("inside_3sigma_before_land_request"),
                "sigma3_max_m": t.get("sigma3_max_m"),
                "land_request": t.get("land_request"),
                "land_commanded_after_request_s": t.get("land_commanded_after_request_s"),
                "touchdown_from_start_m": t.get("touchdown_from_start_m"),
                "stalls_injected": t.get("stalls_injected"),
                "trace_fields": [fields[i] for i in idx],
                "trace": [[row[i] for i in idx] for row in t.get("trace", [])],
                "guard": [[float(g.split(":")[0]), g.split(":")[1]] for g in t.get("guard", [])],
            }
        )
    return {
        "task": d.get("task"),
        "autopilot": d.get("autopilot"),
        "images": d.get("images"),
        "alt_m": d.get("alt_m"),
        "leg_m": d.get("leg_m"),
        "speed_ms": d.get("speed_ms"),
        "limit_m": d.get("limit_m"),
        "margin_m": d.get("margin_m"),
        "dark_s": d.get("dark_s"),
        "provenance": provenance(d, os.path.relpath(f, SRC)),
        "trials": trials,
    }


euroc = json.load(open(os.path.join(SRC, "results", "nav_euroc.json"), encoding="utf-8"))

write(
    "gnss.json",
    {
        "conditions": conditions,
        "long_range": long_runs,
        # doc 45 (A9.3): two trials, judged on three limits; the script's own `pass` also fails on a LAND request
        "sitl_leg_doc45": leg("sitl_nav_down_a93_west.json"),
        # doc 45 (A9.4): control, the same flight without the frame-stall change; reported, not counted
        "sitl_leg_control": leg("sitl_nav_down_a94_control.json"),
        "euroc": euroc,
    },
)

# ---------------------------------------------------------------- test count
source = "docs/research/48-implementation-plan.md"
plan = open(os.path.join(SRC, source), encoding="utf-8").read()
# The published checkpoint and its dated heading are recorded together in doc 48.
commit = "42c9d91"
heading = re.search(rf"^.*?\((\d{{4}}-\d{{2}}-\d{{2}})\).*?at `{commit}`", plan, re.M)
checks = re.search(
    rf"Checks at `{commit}`: pytest [^\n]*?([\d,]+) passed, (\d+) skipped, (\d+) xfailed, (\d+) failed",
    plan,
)
if not heading or not checks:
    raise ValueError(f"Missing published test checkpoint {commit} in {source}")
passed, skipped, xfailed, failed = (int(n.replace(",", "")) for n in checks.groups())
write(
    "tests.json",
    {
        "passed": passed,
        "skipped": skipped,
        "xfailed": xfailed,
        "failed": failed,
        "commit": commit,
        "measured": heading.group(1),
        "source": source,
    },
)
