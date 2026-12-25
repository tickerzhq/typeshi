# Open models as learners, on free GPUs

bench/solve asks a hosted model to learn a language and write programs in it. That allows about 30 calls, so 3 learners an arm, and a real gain under about 20 points is missed. Here the learners are open models on Kaggle's free T4s: 100 learners an arm, three model families, no cost.

**No GPU run has been made yet.** What has run is the same package on four CPU cores on 2026-12-24, with a model far too small to score well: Qwen2.5-Coder-0.5B-Instruct wrote 40 answers, 15,518 tokens, in 103 seconds (150 tokens a second). From a fresh clone the whole command took 4 minutes 13 seconds, installs included. Of 8 programs an arm it solved 4 in TypeScript, 1 in `v0`, 2 with `notes`, 1 in `g1b` and none with the scrambled primer. That shows that the pipe works and says nothing about the languages.

```
node bench/gpu/run.mjs cpu            # the whole pipe here, a 0.5B model on four easy tasks
node bench/gpu/run.mjs kaggle         # the first GPU run. If it stops, run it again and it resumes
node bench/gpu/run.mjs grade cpu      # grade the saved answers again, no model
node bench/gpu/run.mjs power          # the smallest gain the first run finds
node --test bench/test/gpu.test.mjs   # the grading path, no model
```

It needs Node 22 or later, `npm ci --prefix site --ignore-scripts`, bubblewrap, and uv for the Kaggle tool. `cpu` also needs an x86 Linux with glibc 2.39 and installs 3 GB under `.work/`.

## Switching the GPUs on

Kaggle gives about 30 GPU hours a week to an account with a verified phone. Save an API token from kaggle.com/settings as `~/.kaggle/access_token`, or set it as `KAGGLE_API_TOKEN`, and run the `kaggle` command. Only Kaggle's own tool reads the token. Nothing here prints it or puts it in the package. The kernel is private.

## How it works

1. `lib.mjs` builds the prompts with bench/solve's own code, at the commit `protocol.json` pins.
2. `run.mjs` packs them with `learn.py` into one script, `kernel.py`. Kaggle runs that script, and so does `cpu`.
3. `learn.py` asks vLLM every prompt once per seed and saves each raw answer with its seed and token counts, under a header with the model, its revision and the sampling. Ten learners at a time, every arm in each ten, so a run cut short has whole learners.
4. The answers are graded here by bench/solve's grader, inside bubblewrap: no network, no environment, no files but the grader's, and a time limit. If the box does not start, nothing is graded.

vLLM is pinned at 0.32.0, the last release that also comes for CUDA 12, so an older driver on Kaggle does not stop it.

## The models

| model | family, licence | weights | why |
|---|---|---|---|
| Qwen2.5-Coder-14B-Instruct-AWQ | Alibaba, Apache 2.0 | 10.0 GB | the largest coding model here, in its makers' own 4-bit version |
| Seed-Coder-8B-Instruct | ByteDance, MIT | 16.5 GB | a coding model from another family, not quantized |
| granite-4.1-8b | IBM, Apache 2.0 | 17.6 GB | a third family. A general model with code among its listed uses |

Each is split over both T4s. All three are plain dense models that vLLM has long supported, and none of them thinks before it answers. A T4 has no bfloat16 and no FP8, which rules out many newer releases. Two of these were published in bfloat16 and run in float16 here, so `learn.py` first asks for one trivial function and stops if the answer is nonsense.

## The first run

`protocol.json` was frozen before it, with hashes of the prompts and of every file the score depends on. The question: do learners of the evolved language (`g1b`) solve more held-out programs than learners of the one it started from (`v0`)? The other arms are TypeScript, `v0` with advice on taking notes, and a scrambled primer. In one model a gain of 8 points is found about 80% of the time. "Better" is claimed only if two of the three models show it and none shows the opposite.

- **These scores are not bench/solve's.** The learners are other models and get one task a prompt instead of 24, which would not fit in memory. The two are never pooled.
- **The time is not known.** One model writes about 12,000 answers. That may be hours, not minutes, and all three may need more than one week's quota.
- **vLLM does not promise the same text twice** for a seed. The saved answers are the record.
