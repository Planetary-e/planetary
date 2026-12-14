"""Private pipe for one already installed, verified MLX decision model."""

import contextlib
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

FILES = {
    "decision_mlx.py": "c8939ede53305dfca1e81ad05817c97ee43aa980ac20906bac4550fd57c83918",
    "model.safetensors": "a2ddc501725b6d4851a2385e57376935968136ea50972a221e6347f9beac94c3",
    "config.json": "4914db0409873b3cb4de9d7c0074805dadb166dfc3f7e0f28594c682ab442bf1",
    "tokenizer.json": "a5cd9732badce41de57e6efce8302930ded1c1188c5f81feb2bd6c24c4a1941f",
    "tokenizer_config.json": "d3b3242697b41411ab055b442307bec317aea1d7e8dfe3fa8fa1a97bdba279b6",
    "chat_template.jinja": "a4aee8afcf2e0711942cf848899be66016f8d14a889ff9ede07bca099c28f715",
    "readout.json": "96ea8a5c6ecfc30c20cdd369762db5997c5f4fb9821ce0a0318941343eb5e8ba",
    "model.safetensors.index.json": "215f9abadc1cea4d465b01c036dffcac5a84c2fb2386777863eff6928b91ed0b"
}


def load(root):
    for name, digest in FILES.items():
        with (root / name).open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
                raise ValueError("Unexpected local model installation")
    if set(root.glob("*.safetensors")) != {root / "model.safetensors"} or (root / "calibration.json").exists():
        raise ValueError("Unexpected model data")
    spec = importlib.util.spec_from_file_location("decision_mlx", root / "decision_mlx.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module.SystemOneRequest, module.DecisionEngine(root)


def decide(request_type, engine, row):
    request = request_type(state={"request": row["request"]}, questions={"clarify": {
        "type": "choice", "instructions": row["instruction"], "criteria": row["choices"]}})
    response, _ = engine.decide(request)
    return response.answers["clarify"].choice


if __name__ == "__main__":
    with contextlib.redirect_stdout(sys.stderr):
        schema, engine = load(Path(sys.argv[1]).resolve(strict=True))
    print("READY", flush=True)
    for line in sys.stdin:
        try:
            with contextlib.redirect_stdout(sys.stderr):
                result = decide(schema, engine, json.loads(line))
            print(result if result in list("SABCD") else "INVALID", flush=True)
        except Exception:
            print("ERROR", flush=True)
