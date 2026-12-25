"""What the GPU job runs: train one adapter for tock and one for TypeScript, then ask every cell of train.json its exam.

Input: the folder prep.mjs makes. Output: answers and training logs in /opt/ml/output/data, the adapters in /opt/ml/model.
A tiny model goes through every step first, so a broken setup ends before the large one is paid for. No grading here.
TOCK_TOTAL is the most seconds the job may take: under the machine's own limit, so that what is done is saved.
"""
import json, os, shutil, subprocess, sys, time
from pathlib import Path

SRC, WORK, OUT, KEEP = "/opt/ml/input/data/code", "/tmp/tock", "/opt/ml/output/data", "/opt/ml/model"
# pypi.org, read Dec 25 2026. Two environments, because vLLM pins its own torch and transformers.
TRAIN = ["torch==2.14.0", "trl==1.20.0", "peft==0.22.0", "transformers==5.27.1", "accelerate==1.16.0", "datasets==5.2.0"]
ASK = ["vllm==0.35.0"]
T = json.loads(Path(SRC, "train.json").read_text())
start, total = time.time(), float(os.environ.get("TOCK_TOTAL", "17000"))
env = {**os.environ, "HF_HOME": f"{WORK}/hf", "HF_HUB_DISABLE_PROGRESS_BARS": "1", "HF_HUB_DISABLE_TELEMETRY": "1", "DO_NOT_TRACK": "1", "VLLM_NO_USAGE_STATS": "1",
       "VLLM_WORKER_MULTIPROC_METHOD": "spawn", "TOKENIZERS_PARALLELISM": "false", "PYTORCH_ALLOC_CONF": "expandable_segments:True"}


def run(what: str, *cmd: str) -> None:
    left = total - (time.time() - start)
    if left < 60:
        raise SystemExit(f"out of time before {what}")
    print(f"[{time.time() - start:.0f}s] {what}", flush=True)
    subprocess.run(cmd, env=env, check=True, timeout=left)


def both(m: dict, name: str, *few: str) -> None:
    folder = f"{WORK}/{name}"
    os.makedirs(folder, exist_ok=True)
    for lang in ("tock", "ts"):
        run(f"{name}: train on {lang}", f"{WORK}/train/bin/python", f"{SRC}/train.py", f"{SRC}/train-{lang}.jsonl", f"{folder}/{lang}", m["id"], m["revision"], *(["--steps", "2"] if few else []))
        if not few:
            shutil.copytree(f"{folder}/{lang}", f"{KEEP}/{lang}", dirs_exist_ok=True)
            shutil.copy(f"{folder}/{lang}/log.json", f"{OUT}/train-{lang}.json")
    for who, lang in T["cells"]:
        cell = f"{who}-{lang}"
        run(f"{name}: ask {cell}", f"{WORK}/ask/bin/python", f"{SRC}/ask.py", f"{SRC}/exam-{lang}.jsonl", f"{OUT if not few else folder}/{cell}.jsonl", cell, m["id"], m["revision"],
            *([] if who == "base" else ["--adapter", f"{folder}/{who}"]), *few)


def main() -> None:
    for d in (WORK, OUT, KEEP):
        os.makedirs(d, exist_ok=True)
    subprocess.run([sys.executable, "-m", "pip", "install", "-q", "uv"], check=True)
    for name, pins in (("train", TRAIN), ("ask", ASK)):
        subprocess.run(["uv", "venv", "-q", "--python", "3.12", f"{WORK}/{name}"], check=True)
        subprocess.run(["uv", "pip", "install", "-q", "-p", f"{WORK}/{name}/bin/python", *pins], check=True)
    subprocess.run(["nvidia-smi"], check=True)
    both(T["tiny"], "tiny", "--limit", "2")
    print(f"[{time.time() - start:.0f}s] the tiny model went through every step", flush=True)
    both(T["model"], "full")
    print(f"[{time.time() - start:.0f}s] done", flush=True)


if __name__ == "__main__":
    main()
