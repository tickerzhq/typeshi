"""The whole learning test on one machine: start, rounds of trying and copying, then the exam. learn.json says what is compared.

    python job.py <work folder> <output folder>

DRY=1 stops after the tiny model has gone through every step on a few tasks, on a GPU or without one. A real run does the same first,
so a broken setup ends before the hours are spent. TOCK_TOTAL is the most seconds this may take. The exam is not graded here.
"""
import hashlib, json, os, platform, shutil, subprocess, sys, tarfile, time, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
WORK, OUT = (Path(p).resolve() for p in sys.argv[1:3])
L = json.loads((HERE / "learn.json").read_text())
start, total, dry_only = time.time(), float(os.environ.get("TOCK_TOTAL", "31000")), os.environ.get("DRY") == "1"
gpus = len(subprocess.run(["nvidia-smi", "-L"], capture_output=True, text=True).stdout.splitlines()) if shutil.which("nvidia-smi") else 0
# pypi.org, read Dec 26 2026. vLLM 0.32.0 is the last one built for CUDA 12.9, which older drivers still run. It pins its own torch and transformers.
LEARN = ["torch==2.13.0", "transformers==5.19.0", "peft==0.22.0", "accelerate==1.16.0", *(["bitsandbytes==0.51.0"] if gpus else [])]
ASK = ["vllm==0.32.0"]
NODE = ("v26.15.1", "1866b4e5a0116e006cdffd40c32980429760613406df18fa5e8900efd0a662cd")
env = {**os.environ, "HF_HOME": str(WORK / "hf"), "HF_HUB_DISABLE_PROGRESS_BARS": "1", "HF_HUB_DISABLE_TELEMETRY": "1", "DO_NOT_TRACK": "1", "VLLM_NO_USAGE_STATS": "1",
       "VLLM_WORKER_MULTIPROC_METHOD": "spawn", "TOKENIZERS_PARALLELISM": "false", "PYTORCH_ALLOC_CONF": "expandable_segments:True"}
env.pop("DRY", None)


def say(what: str) -> None:
    print(f"[{time.time() - start:.0f}s] {what}", flush=True)


def run(what: str, *jobs: list, **more: str) -> None:
    """Runs one command, or several at once, each on its own GPU. If one fails, all stop and so does the test."""
    left = total - (time.time() - start)
    if left < 60:
        raise SystemExit(f"out of time before {what}: no result")
    say(what)
    open_ = [subprocess.Popen([str(x) for x in j], env={**env, **more, **({"CUDA_VISIBLE_DEVICES": str(i % gpus)} if len(jobs) > 1 and gpus else {})}) for i, j in enumerate(jobs)]
    try:
        for p in open_:
            if p.wait(timeout=max(1, total - (time.time() - start))):
                raise SystemExit(f"{what} failed: no result")
    finally:
        for p in open_:
            if p.poll() is None:
                p.kill()


def setup() -> tuple[str, str, str]:
    run("tools", [sys.executable, "-m", "pip", "install", "-q", "uv"]) if not shutil.which("uv") else None
    uv = shutil.which("uv") or str(Path(sys.executable).parent / "uv")
    pythons = {}
    for name, pins in (("learn", LEARN), *((("ask", ASK),) if gpus else ())):
        if not (WORK / name).exists():
            run(f"environment {name}", [uv, "venv", "-q", "--python", "3.12", WORK / name])
            run(f"packages {name}", [uv, "pip", "install", "-q", "-p", WORK / name / "bin/python", "--torch-backend", "cu129" if gpus else "cpu", *pins])
        pythons[name] = str(WORK / name / "bin/python")
    node = WORK / f"node-{NODE[0]}-linux-x64/bin/node"
    if not node.exists():
        assert platform.machine() == "x86_64", "the pinned Node is for x64"
        pack = urllib.request.urlopen(f"https://nodejs.org/dist/{NODE[0]}/node-{NODE[0]}-linux-x64.tar.gz", timeout=300).read()
        assert hashlib.sha256(pack).hexdigest() == NODE[1], "Node is not the pinned one"
        (WORK / "node.tgz").write_bytes(pack)
        with tarfile.open(WORK / "node.tgz") as t:
            t.extractall(WORK, filter="data")
    env["PATH"] = f"{node.parent}:{env['PATH']}"
    if not (ROOT / "site/node_modules/gpt-tokenizer").exists():  # the grader counts tokens with it: the version and hash in the site's lock file
        run("the grader's one package", ["npm", "ci", "--prefix", ROOT / "site", "--ignore-scripts", "--no-audit", "--no-fund", "--silent"])
    if not Path("/w").exists() and os.access("/", os.W_OK):
        Path("/w").symlink_to(ROOT)
    return pythons["learn"], pythons.get("ask", pythons["learn"]), str(node)


def whole(model: dict, name: str, py: tuple[str, str, str], dry: bool) -> None:
    learner, asker, node = py
    at, keep = WORK / name, OUT / name if dry else OUT
    shutil.rmtree(at, ignore_errors=True)
    keep.mkdir(parents=True, exist_ok=True)
    more, tries, few = ({"DRY": "1"}, 2, ["--steps", "2"]) if dry else ({}, L["tries"], [])
    step = lambda what, *a: run(f"{name}: {what}", [node, "--no-warnings", HERE / "step.mjs", *a], **more)
    learn = lambda rows, out, frm=None: [learner, HERE / "learn.py", at / rows, at / out, model["id"], model["revision"], *(["--from", at / frm] if frm else []), *few]
    ask = lambda rows, n, *cells: [asker, HERE / "ask.py", at / rows, model["id"], model["revision"], n, *(f"{c}={at / a}={at / o}" for c, a, o in cells)]

    def save(*files: str) -> None:
        for f in files:
            p = at / f
            shutil.copy(p / "log.json", keep / f"{f}.log.json") if p.is_dir() else shutil.copy(p, keep / f)

    step("lessons and exam", "prep", at)
    run(f"{name}: start copies", learn("learn-start.jsonl", "start"))
    save("start")
    last = {"try": "start", "copy": "start"}
    for r in range(1, L["rounds"] + 1):
        run(f"{name}: round {r}, try", ask(f"ask-{r}.jsonl", tries, ("try", last["try"], f"tries-{r}.jsonl")))
        step(f"round {r}, grade", "grade", at, str(r))
        save(f"count-{r}.json", f"graded-{r}.jsonl")
        if json.loads((at / f"count-{r}.json").read_text())["programsEach"] == 0:
            raise SystemExit(f"round {r}: the model got nothing right, so it has nothing to learn from: no result")
        jobs = [learn(f"learn-{a}-{r}.jsonl", f"{a}-{r}", last[a]) for a in last]
        run(f"{name}: round {r}, both arms learn", *jobs) if gpus > 1 else [run(f"{name}: round {r}, one arm learns", j) for j in jobs]
        last = {a: f"{a}-{r}" for a in last}
        save(*last.values())
    run(f"{name}: exam", ask("exam.jsonl", 2 if dry else L["learners"], ("start", "start", "exam-start.jsonl"), ("try", last["try"], "exam-try.jsonl"), ("copy", last["copy"], "exam-copy.jsonl")))
    save("exam-start.jsonl", "exam-try.jsonl", "exam-copy.jsonl")


def main() -> None:
    WORK.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    if gpus:
        subprocess.run(["nvidia-smi"], check=True)
    py = setup()
    whole(L["tiny"], "tiny", py, True)
    say("the tiny model went through every step")
    if not dry_only:
        if gpus < 2:
            raise SystemExit("the real run needs two GPUs")
        whole(L["model"], "full", py, False)
        (OUT / "done.json").write_text(json.dumps({"protocol": L["protocol"], "seconds": round(time.time() - start)}))
    say("done")


if __name__ == "__main__":
    main()
