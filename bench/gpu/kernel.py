"""The whole job in one file: the script Kaggle runs, and the same script run here on the CPU.
run.mjs fills in the two strings. It installs vLLM in its own environment and starts learn.py there."""
import base64, gzip, os, pathlib, shutil, subprocess, sys

LEARN, JOB = "@@LEARN@@", "@@JOB@@"
VLLM = "0.32.0"  # the last release built for CUDA 12 too, so it starts on an older driver
TRITON = "triton @ https://github.com/triton-lang/triton-cpu/releases/download/v3.8.0/triton-3.8.0+cpu-cp312-abi3-manylinux_2_27_x86_64.manylinux_2_28_x86_64.whl"

device = os.environ.get("TYPESHI_DEVICE", "cuda")
out = os.environ.get("TYPESHI_OUT", "/kaggle/working")
work = pathlib.Path(os.environ.get("TYPESHI_WORK", "/tmp/typeshi"))
run = lambda *a, **k: subprocess.run([str(x) for x in a], check=True, **k)

work.mkdir(parents=True, exist_ok=True)
for name, packed in (("learn.py", LEARN), ("job.json", JOB)):
    (work / name).write_bytes(gzip.decompress(base64.b64decode(packed)))
if device == "cuda":
    run("nvidia-smi")
venv = work / f"venv-{device}-{VLLM}"
python = venv / "bin/python"
if not (venv / "ready").exists():
    uv = shutil.which("uv")
    if not uv:
        run(sys.executable, "-m", "venv", work / "uv")
        run(work / "uv/bin/pip", "install", "-q", "uv")
        uv = work / "uv/bin/uv"
    variant = "cu129" if device == "cuda" else "cpu"
    run(uv, "venv", "-q", "--clear", "--python", ">=3.12,<3.14", venv)
    run(uv, "pip", "install", "-q", "-p", python, f"vllm=={VLLM}+{variant}", *([TRITON] if device == "cpu" else []),
        "--extra-index-url", f"https://wheels.vllm.ai/{VLLM}/{variant}", "--index-strategy", "first-index", "--torch-backend", variant)
    (venv / "ready").touch()
env = {**os.environ, "VLLM_NO_USAGE_STATS": "1", "DO_NOT_TRACK": "1", "HF_HUB_DISABLE_TELEMETRY": "1", "VLLM_WORKER_MULTIPROC_METHOD": "spawn"}
if device == "cuda":
    env["HF_HOME"] = str(work / "hf")  # /kaggle/working is the output, and weights do not belong there
else:
    env.update(LD_PRELOAD=str(venv / "lib/libiomp5.so"), VLLM_CPU_KVCACHE_SPACE="2")
run(python, work / "learn.py", work / "job.json", out, device, env=env)
