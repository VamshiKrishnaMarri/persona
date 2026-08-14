"""
Aggregate a filled scoring_sheet.csv into the go/no-go scorecard.

Pure Python 3 (stdlib only) — no GPU, no deps. Run:
    python aggregate_scores.py scoring_sheet.csv

Reads one row per (output, reviewer); averages duplicate ids across reviewers, then
computes pass rates vs. the thresholds in SCORING.md and prints a verdict.
"""
from __future__ import annotations

import csv
import statistics
import sys
from collections import defaultdict

# Thresholds (see SCORING.md).
GARMENT_MIN, GARMENT_RATE = 4.0, 0.70
IDENTITY_MIN, IDENTITY_RATE = 4.0, 0.80
FIT_AVG = 3.5
SEVERE_MAX = 0.20
SHOW_RATE = 0.60
TOP_CATEGORIES = {"top", "outerwear", "dress"}


def _num(v: str) -> float | None:
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _yes(v: str) -> bool:
    return (v or "").strip().lower() in ("yes", "y", "1", "true")


def load(path: str) -> list[dict]:
    """One record per output id, averaging numeric scores across reviewers."""
    by_id: dict[str, list[dict[str, str]]] = defaultdict(list)
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            cid = (row.get("id") or "").strip()
            if not cid or cid.startswith("#"):
                continue
            by_id[cid].append(row)

    records = []
    for cid, rows in by_id.items():
        def avg(field: str) -> float | None:
            vals = [n for n in (_num(r.get(field, "")) for r in rows) if n is not None]
            return statistics.mean(vals) if vals else None

        first = rows[0]
        # majority-ish: an output is "severe" if any reviewer flags severe; "would_show"
        # only if a majority said yes (conservative).
        severe = any((r.get("artifacts") or "").strip().lower() == "severe" for r in rows)
        show = sum(_yes(r.get("would_show", "")) for r in rows) >= (len(rows) / 2)
        records.append(
            {
                "id": cid,
                "category": (first.get("garment_category") or "").strip().lower(),
                "skin_tone": (first.get("skin_tone") or "unknown").strip().lower(),
                "garment": avg("garment_fidelity"),
                "identity": avg("identity"),
                "fit": avg("fit_realism"),
                "severe": severe,
                "show": show,
            }
        )
    return records


def _rate(items: list[bool]) -> float:
    return sum(items) / len(items) if items else 0.0


def metrics(records: list[dict]) -> dict:
    n = len(records)
    garment = [r["garment"] for r in records if r["garment"] is not None]
    identity = [r["identity"] for r in records if r["identity"] is not None]
    fit = [r["fit"] for r in records if r["fit"] is not None]
    return {
        "n": n,
        "garment_pass": _rate([g >= GARMENT_MIN for g in garment]) if garment else 0.0,
        "identity_pass": _rate([i >= IDENTITY_MIN for i in identity]) if identity else 0.0,
        "fit_avg": statistics.mean(fit) if fit else 0.0,
        "severe_rate": _rate([r["severe"] for r in records]),
        "show_rate": _rate([r["show"] for r in records]),
    }


def passes(m: dict) -> bool:
    return (
        m["n"] > 0
        and m["garment_pass"] >= GARMENT_RATE
        and m["identity_pass"] >= IDENTITY_RATE
        and m["fit_avg"] >= FIT_AVG
        and m["severe_rate"] < SEVERE_MAX
        and m["show_rate"] >= SHOW_RATE
    )


def bar(label: str, value: float, ok: bool, suffix: str = "") -> str:
    return f"  {'PASS' if ok else 'FAIL'}  {label:22} {value:.0%}{suffix}"


def main() -> None:
    path = sys.argv[1] if len(sys.argv) > 1 else "scoring_sheet.csv"
    records = load(path)
    if not records:
        print(f"No scored rows in {path}.")
        return

    overall = metrics(records)
    tops = metrics([r for r in records if r["category"] in TOP_CATEGORIES])

    print(f"\n=== VTON validation scorecard  ({overall['n']} outputs) ===\n")
    print(bar("garment_fidelity ≥4", overall["garment_pass"], overall["garment_pass"] >= GARMENT_RATE,
              f"  (need ≥{GARMENT_RATE:.0%})"))
    print(bar("identity ≥4", overall["identity_pass"], overall["identity_pass"] >= IDENTITY_RATE,
              f"  (need ≥{IDENTITY_RATE:.0%})"))
    print(f"  {'PASS' if overall['fit_avg'] >= FIT_AVG else 'FAIL'}  {'fit_realism avg':22} "
          f"{overall['fit_avg']:.2f}  (need ≥{FIT_AVG})")
    print(bar("severe artifacts", overall["severe_rate"], overall["severe_rate"] < SEVERE_MAX,
              f"  (need <{SEVERE_MAX:.0%})"))
    print(bar("would_show (headline)", overall["show_rate"], overall["show_rate"] >= SHOW_RATE,
              f"  (need ≥{SHOW_RATE:.0%})"))

    # Breakdowns.
    print("\n  would_show by garment category:")
    cats: dict[str, list[bool]] = defaultdict(list)
    for r in records:
        cats[r["category"] or "unknown"].append(r["show"])
    for cat, shows in sorted(cats.items()):
        print(f"      {cat:12} {_rate(shows):.0%}  (n={len(shows)})")

    print("\n  would_show by skin tone (fairness):")
    tones: dict[str, list[bool]] = defaultdict(list)
    for r in records:
        tones[r["skin_tone"]].append(r["show"])
    tone_rates = {t: _rate(s) for t, s in tones.items()}
    for tone, rate in sorted(tone_rates.items()):
        print(f"      {tone:12} {rate:.0%}  (n={len(tones[tone])})")
    if tone_rates:
        best = max(tone_rates.values())
        laggards = [t for t, r in tone_rates.items() if best > 0 and r < 0.5 * best]
        if laggards:
            print(f"      ⚠ FAIRNESS WARNING: {', '.join(laggards)} < 50% of best group — launch blocker.")

    # Verdict.
    print("\n=== VERDICT ===")
    if passes(overall):
        verdict = "GO — try-on is a feature. Launch generator: fal.ai (~$0.04/img) or licensed model."
    elif passes(tops):
        verdict = (f"CONDITIONAL — tops pass (n={tops['n']}) but full set doesn't. "
                   "Ship TOPS-FIRST; defer bottoms/full-body.")
    else:
        verdict = ("NO-GO — sanity-check ~10 cells on a paid fal.ai model; if also weak, "
                   "lead with sizing instead (teardown fallback).")
    print(f"  {verdict}\n")


if __name__ == "__main__":
    main()
