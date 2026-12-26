"""The whole job on one Kaggle machine. It gets the code and the tasks from the public repository at one commit.

GPU: both languages at once, a T4 each, first the tiny plan and then the full one. CPU: the tiny plan alone, on a smaller model, as a rehearsal.
Settings: COMMIT (required), SEED, and PLAN=tiny to stop after the tiny plan. What it writes to OUT is kept.
"""
import base64, hashlib, io, json, os, shutil, subprocess, sys, tarfile, time, urllib.request
from pathlib import Path

COMMIT, OUT, WORK = os.environ["COMMIT"], Path(os.environ.get("OUT", "/kaggle/working")), Path(os.environ.get("WORK", "/tmp/result"))
NODE = ("https://nodejs.org/dist/v26.15.1/node-v26.15.1-linux-x64.tar.xz", "382e7f8a496c242fcfa2063d23d7904cb5b0629a6cb059e26548f047511e41ae")
start = time.time()
say = lambda *a: print(f"[{time.time() - start:6.0f}s] job:", *a, flush=True)


def get(url: str) -> bytes:
    for n in range(5):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                return r.read()
        except OSError as e:
            say(f"{url}: {e}")
            time.sleep(5 * 2 ** n)
    raise SystemExit(f"could not get {url}")


def unpack(data: bytes, to: Path) -> Path:
    shutil.rmtree(to, ignore_errors=True)
    to.mkdir(parents=True)
    tarfile.open(fileobj=io.BytesIO(data)).extractall(to, filter="data")
    return next(to.iterdir())


WORK.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)
assert len(COMMIT) == 40, "COMMIT must be a full commit id"
# A checkout and not an archive: bench/gpu reads the grader at a commit of its own, and fetches it the same way.
repo = WORK / "repo"
shutil.rmtree(repo, ignore_errors=True)
for cmd in (["init", "-q", str(repo)], ["-C", str(repo), "remote", "add", "origin", "https://github.com/tickerzhq/tock"],
            ["-C", str(repo), "fetch", "-q", "--depth=1", "origin", COMMIT], ["-C", str(repo), "checkout", "-q", COMMIT]):
    subprocess.run(["git", *cmd], check=True)
packed = get(NODE[0])
assert hashlib.sha256(packed).hexdigest() == NODE[1], "Node is not the pinned one"
env = {**os.environ, "PATH": f"{unpack(packed, WORK / 'node') / 'bin'}:{os.environ['PATH']}", "HF_HUB_DISABLE_TELEMETRY": "1", "DO_NOT_TRACK": "1", "TOKENIZERS_PARALLELISM": "false", "PYTORCH_ALLOC_CONF": "expandable_segments:True"}
want = json.loads((repo / "site/package-lock.json").read_text())["packages"]["node_modules/gpt-tokenizer"]
data = get(want["resolved"])
assert want["integrity"] == "sha512-" + base64.b64encode(hashlib.sha512(data).digest()).decode(), "gpt-tokenizer is not the locked one"
shutil.copytree(unpack(data, WORK / "npm"), repo / "site/node_modules/gpt-tokenizer")
here = repo / "bench/result"
R = json.loads((here / "result.json").read_text())
subprocess.run(["node", "--no-warnings", here / "prep.mjs", WORK / "job"], env=env, check=True)

import torch
from huggingface_hub import snapshot_download

gpus = torch.cuda.device_count()
say(f"torch {torch.__version__}, {gpus} GPUs, {os.cpu_count()} cores")
if gpus:
    subprocess.run(["nvidia-smi"], check=True)
    if gpus < 2:
        raise SystemExit("this job needs two GPUs, one a language")
model = R["model"] if gpus else R["tiny"]
folder = snapshot_download(model["id"], revision=model["revision"], allow_patterns=["*.json", "*.safetensors", "*.txt"], cache_dir=str(WORK / "hf"))
say("model", model["id"])


def both(plan: str, out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    runs, failed = [], []
    for i, lang in enumerate(("tock", "ts")):
        e = {**env, **({"CUDA_VISIBLE_DEVICES": str(i)} if gpus else {"OMP_NUM_THREADS": str(max(1, os.cpu_count() // 2))})}
        runs.append((lang, subprocess.Popen([sys.executable, "-u", here / "learn.py", WORK / "job", out, lang, folder, plan], env=e)))
    for lang, p in runs:
        if p.wait() != 0:
            failed.append(lang)
    say(plan, "failed in " + " and ".join(failed) if failed else "went through every step")
    if failed:
        raise SystemExit(1)


both("tiny" if gpus else "cpu", OUT / "tiny" if gpus else OUT)
if gpus and os.environ.get("PLAN", "full") == "full":
    both("full", OUT)
(OUT / "job.json").write_text(json.dumps({"commit": COMMIT, "seed": os.environ.get("SEED", "1"), "torch": torch.__version__, "gpus": [torch.cuda.get_device_name(i) for i in range(gpus)], "seconds": round(time.time() - start)}))
