"""Optional LOCAL research bridge. No network calls or web-server execution.
Run only reviewed software in a dedicated virtual environment/workspace.
The native model files must already be prepared and validated.
"""
import argparse
import csv
import hashlib
import importlib.metadata
import json
import math
import pathlib
import subprocess
import sys
from datetime import datetime, timezone

def sha(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()

def inventory(paths):
    return [{"file": str(p.resolve()), "sha256": sha(p), "bytes": p.stat().st_size}
            for p in paths]

def create_run(out, data):
    out.mkdir(parents=True, exist_ok=False)
    data["started_utc"] = datetime.now(timezone.utc).isoformat()
    write_json(out / "provenance.json", data)

def write_json(path, obj):
    path.write_text(json.dumps(obj, indent=2, allow_nan=False), encoding="utf-8")

def model_run(a):
    cwd = a.project.resolve()
    if not cwd.is_dir():
        raise ValueError("Project directory does not exist")
    if a.engine == "greenlight":
        version = importlib.metadata.version("greenlight")
        if version != "2.0.7":
            raise ValueError("Reviewed example targets GreenLight 2.0.7; use an isolated pinned environment")
        command = [sys.executable, "-c", "from greenlight import GreenLight; GreenLight().run()"]
        if a.native_args:
            raise ValueError("GreenLight command runs only the default upstream example")
        native = []
    else:
        if not a.executable or not a.version:
            raise ValueError("Supply the reviewed official AquaCrop executable and exact version")
        exe = a.executable.resolve(strict=True)
        if not exe.is_file():
            raise ValueError("Executable must be a file")
        version = a.version
        command = [str(exe)] + a.native_args
        native = inventory([exe])
    inputs = inventory(a.input)
    out = a.output.resolve()
    data = {"engine": a.engine, "version": version, "command": command,
            "project_directory": str(cwd), "inputs": inputs, "executable": native,
            "scope": "upstream local run; not a calibrated Narwal capsicum prediction"}
    create_run(out, data)
    rc = None
    status = "failed"
    try:
        with (out / "stdout.log").open("wb") as stdout, (out / "stderr.log").open("wb") as stderr:
            completed = subprocess.run(command, cwd=cwd, stdout=stdout, stderr=stderr,
                                       timeout=a.timeout, check=False, shell=False)
            rc = completed.returncode
        status = "process completed; scientific validation pending" if rc == 0 else "native process failed"
    except subprocess.TimeoutExpired:
        status = "timeout"
    except OSError as exc:
        status = "launch failed: " + str(exc)
    data.update({"status": status, "return_code": rc,
                 "finished_utc": datetime.now(timezone.utc).isoformat()})
    # Output locations depend on the upstream release/project; explicit user paths only.
    data["reported_native_outputs"] = inventory([p for p in a.native_output if p.is_file()])
    data["missing_native_outputs"] = [str(p) for p in a.native_output if not p.is_file()]
    data["logs"] = inventory([out / "stdout.log", out / "stderr.log"])
    write_json(out / "provenance.json", data)
    print(status)
    return 0 if rc == 0 and not data["missing_native_outputs"] else 1

def plantcv_run(a):
    import cv2
    import numpy as np
    from plantcv import plantcv as pcv
    version = importlib.metadata.version("plantcv")
    if version != a.version:
        raise ValueError(f"Expected reviewed PlantCV {a.version}, installed {version}")
    if not 0 <= a.threshold <= 255:
        raise ValueError("Threshold must be 0-255")
    if a.image.stat().st_size > 30 * 1024 * 1024:
        raise ValueError("Image must be at most 30 MB")
    image = cv2.imread(str(a.image), cv2.IMREAD_COLOR)
    if image is None or image.size == 0 or image.shape[0] * image.shape[1] > 30_000_000:
        raise ValueError("Unreadable or overly large image")
    # Original excess-green transform: map signed [-510,510] to uint8.
    b, g, r = [image[:, :, i].astype(np.float32) for i in range(3)]
    exg = np.clip((2*g-r-b+510)/4, 0, 255).astype(np.uint8)
    mask = pcv.threshold.binary(gray_img=exg, threshold=a.threshold, object_type="light")
    selected = int(np.count_nonzero(mask))
    total = int(mask.size)
    out = a.output.resolve()
    data = {"engine": "PlantCV", "version": version, "inputs": inventory([a.image]),
            "threshold": a.threshold, "pixels_selected": selected, "pixels_total": total,
            "fraction": selected/total,
            "scope": "colour segmentation only; not diagnosis, lesion severity or physical leaf area"}
    create_run(out, data)
    if not cv2.imwrite(str(out / "mask.png"), mask):
        raise RuntimeError("Mask could not be saved")
    data["outputs"] = inventory([out / "mask.png"])
    data["status"] = "segmentation completed; manual validation pending"
    write_json(out / "provenance.json", data)
    print(json.dumps(data, indent=2))
    return 0

def pairs(a):
    # Join by explicit observation ID, never by accidental row order.
    def read(p, column):
        out = {}
        with p.open(newline="", encoding="utf-8-sig") as f:
            rows = csv.DictReader(f)
            if not rows.fieldnames or not {"id", column}.issubset(rows.fieldnames):
                raise ValueError(f"{p.name}: requires id,{column}")
            for row in rows:
                key = row["id"].strip()
                value = float(row[column])
                if not key or key in out or not math.isfinite(value):
                    raise ValueError("Empty/duplicate ID or non-finite value")
                out[key] = value
        return out
    o, p = read(a.observed, "observed"), read(a.predicted, "predicted")
    if o.keys() != p.keys() or not 2 <= len(o) <= 2000:
        raise ValueError("Use identical IDs and 2–2000 matched records; no silent dropping")
    if not a.units.strip():
        raise ValueError("Record variable and units")
    out = a.output.resolve()
    err = [p[k]-o[k] for k in o]
    mean = math.fsum(o.values())/len(o)
    sse = math.fsum(e*e for e in err)
    sst = math.fsum((v-mean)**2 for v in o.values())
    data = {"variable_and_units": a.units, "inputs": inventory([a.observed, a.predicted]),
            "n": len(o), "bias": math.fsum(err)/len(o),
            "mae": math.fsum(abs(e) for e in err)/len(o), "rmse": math.sqrt(sse/len(o)),
            "nse": 1-sse/sst if sst else None,
            "scope": "matched numerical validation; no universal pass threshold"}
    create_run(out, data)
    with (out / "observed-predicted.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["observed", "predicted"])
        w.writerows((o[k], p[k]) for k in sorted(o))
    data["outputs"] = inventory([out / "observed-predicted.csv"])
    write_json(out / "provenance.json", data)
    print(json.dumps(data, indent=2))
    return 0

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    model = sub.add_parser("run-model")
    model.add_argument("engine", choices=["greenlight", "aquacrop"])
    model.add_argument("--project", type=pathlib.Path, required=True)
    model.add_argument("--output", type=pathlib.Path, required=True)
    model.add_argument("--executable", type=pathlib.Path)
    model.add_argument("--version")
    model.add_argument("--input", type=pathlib.Path, action="append", default=[])
    model.add_argument("--native-output", type=pathlib.Path, action="append", default=[])
    model.add_argument("--timeout", type=int, default=600)
    model.add_argument("--native-args", nargs=argparse.REMAINDER, default=[])
    model.set_defaults(func=model_run)
    pc = sub.add_parser("plantcv")
    pc.add_argument("--image", type=pathlib.Path, required=True)
    pc.add_argument("--version", required=True)
    pc.add_argument("--threshold", type=int, required=True)
    pc.add_argument("--output", type=pathlib.Path, required=True)
    pc.set_defaults(func=plantcv_run)
    pair = sub.add_parser("pair")
    pair.add_argument("--observed", type=pathlib.Path, required=True)
    pair.add_argument("--predicted", type=pathlib.Path, required=True)
    pair.add_argument("--units", required=True)
    pair.add_argument("--output", type=pathlib.Path, required=True)
    pair.set_defaults(func=pairs)
    a = parser.parse_args()
    if getattr(a, "timeout", 1) not in range(1, 3601):
        parser.error("Timeout must be 1–3600 seconds")
    try:
        return a.func(a)
    except (ValueError, OSError, ImportError, RuntimeError) as exc:
        parser.exit(2, f"Error: {exc}\n")

if __name__ == "__main__":
    sys.exit(main())
