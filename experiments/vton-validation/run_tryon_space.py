"""
Batch-run a public Hugging Face virtual try-on Space over the test matrix.

$0 and no local GPU: inference happens on the Space's GPU; this just sends image
pairs and saves the results. Runs on a laptop or a free Colab.

Usage:
    pip install gradio_client pillow
    # First, inspect the Space's real signature (arg order + api_name vary!):
    python -c "from gradio_client import Client; print(Client('<space>').view_api())"
    python run_tryon_space.py --matrix test_matrix.csv --out ./outputs \
        --space Kwai-Kolors/Kolors-Virtual-Try-On --api-name /tryon

Notes:
- Different Spaces expect different args. This sends (person, garment) positionally
  by default; adjust `--api-name` / the call below to match `view_api()` output.
- Public Spaces rate-limit and sleep. If you hit limits, duplicate the Space to your
  own free account and pass its id to --space.
- This file is throwaway research tooling. It imports nothing from the Persona app.
"""
from __future__ import annotations

import argparse
import csv
import os
import shutil
import time


def load_matrix(path: str) -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            # Skip comment/blank rows.
            first = (row.get("id") or "").strip()
            if not first or first.startswith("#"):
                continue
            rows.append(row)
    return rows


def extract_image_path(result: object) -> str | None:
    """gradio_client returns a filepath, or a (list/tuple/dict) containing one."""
    if isinstance(result, str):
        return result
    if isinstance(result, (list, tuple)):
        for item in result:
            found = extract_image_path(item)
            if found:
                return found
        return None
    if isinstance(result, dict):
        # e.g. {"image": "/tmp/x.png"} or {"path": ...}
        for key in ("image", "path", "name", "url"):
            val = result.get(key)
            if isinstance(val, str):
                return val
    return None


def main() -> None:
    ap = argparse.ArgumentParser(description="Batch try-on over a public HF Space.")
    ap.add_argument("--matrix", default="test_matrix.csv")
    ap.add_argument("--out", default="./outputs")
    ap.add_argument("--space", required=True, help="HF Space id, e.g. Kwai-Kolors/Kolors-Virtual-Try-On")
    ap.add_argument("--api-name", default=None, help="predict api_name from view_api(), e.g. /tryon")
    ap.add_argument("--hf-token", default=os.environ.get("HF_TOKEN"), help="optional, raises rate limits")
    args = ap.parse_args()

    from gradio_client import Client, handle_file  # imported here so --help needs no deps

    os.makedirs(args.out, exist_ok=True)
    rows = load_matrix(args.matrix)
    print(f"{len(rows)} cell(s) from {args.matrix} → Space {args.space}")

    client = Client(args.space, hf_token=args.hf_token)
    log_path = os.path.join(args.out, "run_log.csv")
    with open(log_path, "w", newline="", encoding="utf-8") as logf:
        log = csv.writer(logf)
        log.writerow(["id", "status", "latency_s", "output", "error"])
        for row in rows:
            cell_id = row["id"]
            person, garment = row["person_path"], row["garment_path"]
            if not (os.path.exists(person) and os.path.exists(garment)):
                log.writerow([cell_id, "missing_input", "", "", f"{person} or {garment} not found"])
                print(f"  {cell_id}: SKIP (missing input)")
                continue
            t0 = time.perf_counter()
            try:
                kwargs = {"api_name": args.api_name} if args.api_name else {}
                # Default: (person_image, garment_image). Adjust to match view_api().
                result = client.predict(handle_file(person), handle_file(garment), **kwargs)
                latency = round(time.perf_counter() - t0, 1)
                src = extract_image_path(result)
                if not src or not os.path.exists(src):
                    log.writerow([cell_id, "no_output", latency, "", repr(result)[:200]])
                    print(f"  {cell_id}: no image in result")
                    continue
                dst = os.path.join(args.out, f"{cell_id}.png")
                shutil.copyfile(src, dst)
                log.writerow([cell_id, "ok", latency, dst, ""])
                print(f"  {cell_id}: ok ({latency}s) → {dst}")
            except Exception as exc:  # keep the batch alive on any single failure
                latency = round(time.perf_counter() - t0, 1)
                log.writerow([cell_id, "error", latency, "", f"{type(exc).__name__}: {exc}"])
                print(f"  {cell_id}: ERROR {type(exc).__name__}: {exc}")

    print(f"\nDone. Outputs in {args.out}/  ·  log: {log_path}")
    print("Next: review each output and fill scoring_sheet.csv, then run aggregate_scores.py")


if __name__ == "__main__":
    main()
