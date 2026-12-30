#!/usr/bin/env python3
"""Turn the MMASH dataset into hourly averages for Circadia.

1. Download MMASH.zip from https://physionet.org/content/mmash/
2. python tools/build_people.py path/to/MMASH.zip

Writes people.js next to index.html. Uses only the Python standard library.
"""
import csv, io, json, pathlib, sys, zipfile
from collections import defaultdict

SLEEP, EAT, SCREEN, COFFEE = {1}, {7}, {8, 9}, {10}

def rows(z, name):
    with z.open(name) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, "utf-8-sig"))

def hours(t):
    p = [float(x) for x in t.strip().split(":")]
    return p[0] + p[1] / 60 + (p[2] / 3600 if len(p) > 2 else 0)

def main(path):
    z = zipfile.ZipFile(path)
    acti = [n for n in z.namelist() if n.lower().endswith("actigraph.csv") and "__MACOSX" not in n]
    diary = [n for n in z.namelist() if n.lower().endswith("/activity.csv") and "__MACOSX" not in n]
    if not acti:
        sys.exit("No Actigraph.csv files found. Is this MMASH.zip from PhysioNet?")
    hr, steps = [[] for _ in range(24)], [[] for _ in range(24)]
    for n in acti:                                   # one average per person per hour, then across people
        h_sum, h_n, s_sum, s_n = [defaultdict(float) for _ in range(4)]
        for r in rows(z, n):
            r = {k.strip().lower(): v for k, v in r.items() if k}
            try:
                h = int(hours(r["time"])) % 24
                s_sum[h] += float(r["steps"]); s_n[h] += 1
                bpm = float(r["hr"])
            except (KeyError, TypeError, ValueError):
                continue
            if 30 <= bpm <= 220:
                h_sum[h] += bpm; h_n[h] += 1
        for h in range(24):
            if h_n[h] > 300: hr[h].append(h_sum[h] / h_n[h])
            if s_n[h] > 300: steps[h].append(s_sum[h] / s_n[h] * 3600)
    share = {k: [0.0] * 24 for k in ("sleep", "eat", "screen", "coffee")}
    people = 0
    for n in diary:                                  # share of people doing each thing in each hour
        did = {k: set() for k in share}
        for r in rows(z, n):
            r = {k.strip().lower(): v for k, v in r.items() if k}
            try:
                a, b, c = hours(r["start"]), hours(r["end"]), int(float(r["activity"]))
            except (KeyError, TypeError, ValueError, AttributeError):
                continue
            b = b if b > a else b + 24
            for key, codes in (("sleep", SLEEP), ("eat", EAT), ("screen", SCREEN), ("coffee", COFFEE)):
                if c in codes:
                    did[key] |= {h % 24 for h in range(int(a), int(b - 1e-6) + 1)}
        people += 1
        for k in share:
            for h in did[k]: share[k][h] += 1
    mean = lambda v, d=1: round(sum(v) / len(v), d) if v else None
    out = {"n": len(acti), "hr": [mean(v) for v in hr], "steps": [mean(v, 0) for v in steps]}
    out.update({k: [round(x / max(people, 1), 3) for x in v] for k, v in share.items()})
    dest = pathlib.Path(__file__).resolve().parent.parent / "people.js"
    dest.write_text("/* Hourly averages from MMASH: Rossi et al. 2020, PhysioNet, doi.org/10.13026/cerq-fc86, Open Database License 1.0. */\n"
                    "window.CIRCADIA_PEOPLE=" + json.dumps(out) + ";\n", encoding="utf-8")
    print(f"Wrote {dest} from {len(acti)} people")

if __name__ == "__main__":
    if len(sys.argv) != 2: sys.exit(__doc__)
    main(sys.argv[1])
