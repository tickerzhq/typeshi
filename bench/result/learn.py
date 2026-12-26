"""One language, one GPU: copy right programs, then go on in two ways for the same time, and sit the exam after each.

    python learn.py <job folder> <out folder> <tock|ts> <model folder> [plan]

warm    learn from right programs another model wrote, once through (as bench/train did)
result  from warm: write programs, run them, learn from which were right
copy    from warm: go on learning from the right programs, for as many seconds
The plan is a key of result.json's "plans". No exam answer is graded here.
"""
import gzip, json, math, os, random, subprocess, sys, time
from pathlib import Path

import torch
from transformers import AutoTokenizer

sys.path.insert(0, str(Path(__file__).parent))
from model import Model

job, out, lang, folder = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3], sys.argv[4]
R = json.loads((Path(__file__).parent / "result.json").read_text())
plan = R["plans"][sys.argv[5] if len(sys.argv) > 5 else "full"]
seed, gpu = int(os.environ.get("SEED", "1")), torch.cuda.is_available()
device, dtype, start = "cuda" if gpu else "cpu", torch.float16 if gpu else torch.bfloat16, time.time()
out.mkdir(parents=True, exist_ok=True)
say = lambda *a: print(f"[{time.time() - start:6.0f}s] {lang}", *a, flush=True)
rows = lambda f: [json.loads(l) for l in open(job / f, encoding="utf-8")]


def keep(name: str, xs: list) -> None:
    with gzip.open(out / f"{name}.jsonl.gz", "wt", encoding="utf-8") as f:
        f.writelines(json.dumps(x, ensure_ascii=False) + "\n" for x in xs)


tok = AutoTokenizer.from_pretrained(folder)
END = {tok.convert_tokens_to_ids("<|im_end|>"), tok.convert_tokens_to_ids("<|endoftext|>")}
practice, exam = rows(f"practice-{lang}.jsonl"), rows(f"exam-{lang}.jsonl")
for r in practice + exam:
    chat = [{"role": "system", "content": r["system"]}, {"role": "user", "content": r["text"]}]
    r["ids"] = tok(tok.apply_chat_template(chat, tokenize=False, add_generation_prompt=True), add_special_tokens=False)["input_ids"]
low, high = min(r["ids"] for r in practice + exam), max(r["ids"] for r in practice + exam)
shared = next(i for i, (a, b) in enumerate(zip(low, high)) if a != b)  # what all begin with, the first and last in order share
guide = low[:shared]
for r in practice + exam:
    r["ids"] = r["ids"][shared:]
for r in practice:
    r["programs"] = [tok(p, add_special_tokens=False)["input_ids"] + [tok.convert_tokens_to_ids("<|im_end|>")] for p in r["programs"]]
if "tasks" in plan:  # a trial: the shortest tasks, so that the untrained model gets some right and every step is reached
    practice = sorted(practice, key=lambda r: min(map(len, r["programs"])))[: plan["tasks"]]
    exam = exam[: plan["tasks"]]
m = Model(folder, device, dtype, R["lora"]["r"], R["lora"]["alpha"], seed)
S, L = {**R["sampling"], **plan.get("sampling", {})}, {**R["learning"], **plan.get("learning", {})}
say(f"{len(practice)} tasks to practise, {len(exam)} on the exam, a guide of {len(guide)} tokens, {len(m.params())} parts to learn")
probe = tok("<|im_start|>user\nWrite a JavaScript function add(a, b) that returns a + b. Only the code.<|im_end|>\n<|im_start|>assistant\n", add_special_tokens=False)["input_ids"]
said = tok.decode(m.sample(probe[:4], [probe[4:]], 1, END, 80, 0.01, 1.0, torch.Generator(device).manual_seed(0))[0][0][0])
if "return" not in said and "=>" not in said:
    raise SystemExit(f"the model does not write sense in {dtype}: {said!r}")


class Learner:
    """Adam on the adapter. The rate rises for the first twentieth of the phase and falls to nothing at its end."""

    def __init__(self):
        self.opt, self.room, self.lost = torch.optim.AdamW(m.params(), lr=L["rate"], weight_decay=0.0), L["pack"], 0
        self.loss_scale, self.good = 2.0 ** 12 if gpu else 1.0, 0

    def packs(self, items: list) -> list:
        """items: (task, answer, weight). Split into passes that fit, the answers to one task side by side."""
        packs, size = [], 0
        for t, a, w in items:
            more = len(a) + (0 if packs and packs[-1] and packs[-1][-1][0] is t else len(t))
            if not packs or size + more > self.room:
                packs.append([])
                size, more = len(guide), len(a) + len(t)
            packs[-1].append((t, a, w))
            size += more
        return packs

    def step(self, items: list, done: float, temperature: float) -> float:
        """One update from the weighted log probabilities of some answers."""
        for g in self.opt.param_groups:
            g["lr"] = L["rate"] * min(1.0, done / 0.05 + 0.02) * 0.5 * (1 + math.cos(math.pi * min(1.0, done)))
        while True:
            try:
                self.opt.zero_grad(set_to_none=True)
                total = 0.0
                for p in self.packs(items):
                    tasks = []
                    for t, a, _ in p:
                        if not tasks or tasks[-1][0] is not t:
                            tasks.append((t, []))
                        tasks[-1][1].append(a)
                    lps = [lp for x in m.logprobs(guide, tasks, temperature) for lp in x]
                    loss = -sum((lp * w).sum() for lp, (_, _, w) in zip(lps, p))
                    (loss * self.loss_scale).backward()
                    total += loss.item()
                break
            except torch.OutOfMemoryError:
                self.room, self.lost = int(self.room * 0.8), self.lost + 1
                torch.cuda.empty_cache()
                say(f"out of memory: passes of {self.room} tokens from here on")
                if self.room < len(guide) + 1500:
                    raise
        for p in m.params():
            p.grad.div_(self.loss_scale)
        norm = torch.nn.utils.clip_grad_norm_(m.params(), L["clip"])
        if not torch.isfinite(norm):  # half precision ran over: take a smaller scale and leave this one out
            self.loss_scale, self.good, self.lost = self.loss_scale / 2, 0, self.lost + 1
            return float("nan")
        self.opt.step()
        self.good += 1
        if gpu and self.good % 100 == 0:
            self.loss_scale = min(self.loss_scale * 2, 2.0 ** 16)
        return total


def answers(tasks: list, each: int, rng: torch.Generator, at_once: int) -> list:
    """`each` answers to every task, at most `at_once` being written together."""
    got, n, size = [], 0, max(1, at_once // each)
    while n < len(tasks):
        try:
            got += m.sample(guide, [t["ids"] for t in tasks[n:n + size]], each, END, S["max_tokens"], S["temperature"], S["top_p"], rng)
            n += size
        except torch.OutOfMemoryError:
            torch.cuda.empty_cache()
            if size == 1:
                raise
            size //= 2
            say(f"out of memory: {size} tasks at once from here on")
    return got


def sit(who: str) -> None:
    t0, rng, saved = time.time(), torch.Generator(device).manual_seed(1000 + seed), []
    order = sorted(exam, key=lambda r: len(r["ids"]))
    for r, xs in zip(order, answers(order, plan.get("learners", R["learners"]), rng, S["at_once"])):
        for i, (ids, ended) in enumerate(xs):
            saved.append({"cell": f"{who}-{lang}", "task": r["id"], "learner": i + 1, "finish": "stop" if ended else "length", "tokens_out": len(ids), "text": tok.decode(ids, skip_special_tokens=True)})
    keep(f"{who}-{lang}", saved)
    say(f"{who}: {len(saved)} exam answers, {sum(x['tokens_out'] for x in saved)} tokens, {time.time() - t0:.0f}s")


def copying(seconds: float, passes: float, log: list, order: random.Random) -> None:
    """Right programs, a few to an update, never two of one task in it."""
    t0, learner, step, seen = time.time(), Learner(), 0, 0
    whole, queue = sum(len(r["programs"]) for r in practice), []
    while (gone := time.time() - t0) < seconds and seen < whole * passes:
        if len(queue) < L["copies"]:
            for k in range(3):  # every task's first program, then the second ones: a task never meets itself in one update
                turn = [(r, r["programs"][k]) for r in practice if len(r["programs"]) > k]
                order.shuffle(turn)
                queue += turn
        batch, queue = queue[: L["copies"]], queue[L["copies"]:]
        n = sum(len(p) for _, p in batch)
        loss = learner.step([(r["ids"], p, 1.0 / n) for r, p in batch], max(gone / seconds, seen / (whole * passes)), 1.0)
        step, seen = step + 1, seen + len(batch)
        log.append({"step": step, "seconds": round(time.time() - t0, 1), "programs": seen, "tokens": n, "loss": round(loss, 4), "lost": learner.lost})
        if step % 20 == 0 or step < 3:
            say("copying", log[-1])


def practising(seconds: float, log: list, order: random.Random) -> list:
    """Its own programs, paid by their result. All or nothing, against the others it wrote for the same task."""
    pay = subprocess.Popen(["node", "--no-warnings", str(Path(__file__).parent / "reward.mjs"), str(job / "tasks.jsonl"), lang, "2"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    t0, learner, step, queue, written = time.time(), Learner(), 0, [], []
    rng, G = torch.Generator(device).manual_seed(seed), L["group"]
    while (gone := time.time() - t0) < seconds:
        if len(queue) < L["tasks"]:
            turn = practice[:]
            order.shuffle(turn)
            queue += turn
        batch, queue = queue[: L["tasks"]], queue[L["tasks"]:]
        got = answers(batch, G, rng, S["at_once"])
        t1 = time.time()
        flat = [{"task": r["id"], "text": tok.decode(ids, skip_special_tokens=True), "finished": ended} for r, xs in zip(batch, got) for ids, ended in xs]
        pay.stdin.write(json.dumps({"answers": flat}) + "\n")
        pay.stdin.flush()
        said = json.loads(pay.stdout.readline())
        assert len(said) == len(flat), "a verdict is missing"
        t2, items, mixed = time.time(), [], 0
        for i, (r, xs) in enumerate(zip(batch, got)):
            paid = [float(v == "right") for v in said[i * G: (i + 1) * G]]
            mean = sum(paid) / G
            if mean in (0.0, 1.0):  # all alike: nothing to tell apart, and its share of the update is zero
                continue
            mixed, spread = mixed + 1, math.sqrt(mean * (1 - mean))
            items += [(r["ids"], ids, (p - mean) / spread / (G * L["tasks"] * len(ids))) for (ids, _), p in zip(xs, paid)]
        if items:
            learner.step(items, gone / seconds, S["temperature"])
        step += 1
        written += [{"step": step, **a, "verdict": v} for a, v in zip(flat, said)]
        why = {v: said.count(v) for v in sorted(set(said))}
        log.append({"step": step, "seconds": round(time.time() - t0, 1), "write": round(t1 - t0 - gone, 1), "grade": round(t2 - t1, 1), "learn": round(time.time() - t2, 1), "mixed": mixed,
                    "tokens": sum(len(ids) for xs in got for ids, _ in xs), "verdicts": why, "lost": learner.lost})
        say("practising", log[-1])
    pay.stdin.close()
    pay.wait()
    return written


logs = {"seed": seed, "device": torch.cuda.get_device_name() if gpu else "cpu", "guide": len(guide), "warm": [], "result": [], "copy": []}
note = lambda: (out / f"log-{lang}.json").write_text(json.dumps(logs))
copying(plan["warm"], 1, logs["warm"], random.Random(seed))
m.save(str(out / f"warm-{lang}.safetensors"))
warm = m.state()
note()
sit("warm")
keep(f"practice-{lang}", practising(plan["more"], logs["result"], random.Random(seed + 1)))
m.save(str(out / f"result-{lang}.safetensors"))
note()
sit("result")
m.restore(warm)
copying(plan["more"], 10 ** 9, logs["copy"], random.Random(seed + 1))
m.save(str(out / f"copy-{lang}.safetensors"))
note()
t0 = time.time()
sit("copy")
if time.time() - start + 1.5 * (time.time() - t0) > plan.get("deadline", 10 ** 9):  # the untrained model is for reading only, so it is what gives way
    say("no time left for the untrained model")
    raise SystemExit(0)
with torch.no_grad():
    for k, v in m.lora.items():
        if k.endswith(".b"):
            v.zero_()
sit("base")
logs["finished"] = True
note()
say("done")
