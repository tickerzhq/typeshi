"""Asks one open model every prompt of a job once per seed, in batches, and saves the raw answers.

    python learn.py job.json <out folder> cuda|cpu

A learner is one seed: its answers to every prompt. Learners are saved a chunk at a time, each chunk holding every
prompt, so a run that stops early leaves whole learners and never more of one arm than of another.
"""
import gzip, json, os, sys, time


def main(job_file, out, device):
    import vllm
    from vllm import LLM, SamplingParams

    job = json.load(open(job_file, encoding="utf-8"))
    model, engine, sampling = job["model"], job["engine"], job["sampling"]
    os.makedirs(out, exist_ok=True)
    started = time.time()
    # A T4 has no bfloat16. The CPU build is unstable in float16, by vLLM's own docs.
    dtype = "float16" if device == "cuda" else "bfloat16"
    extra = {"tensor_parallel_size": engine["gpus"], "gpu_memory_utilization": 0.9} if device == "cuda" else {}
    llm = LLM(model=model["id"], revision=model["revision"], tokenizer_revision=model["revision"], dtype=dtype,
              max_model_len=engine["max_model_len"], enable_prefix_caching=True, seed=0, **extra)
    # A model that overflows in half precision writes one token for ever. That is a broken engine, not a poor learner.
    probe = llm.chat([{"role": "user", "content": "Write a JavaScript function add(a, b) that returns a + b. Only the code."}],
                     SamplingParams(temperature=0, max_tokens=80), use_tqdm=False)[0].outputs[0].text
    if "return" not in probe and "=>" not in probe:
        raise SystemExit(f"{model['id']} does not write sense in {dtype}: {probe[:200]!r}")
    print(f"loaded in {time.time() - started:.0f}s", flush=True)

    chats = [[{"role": "system", "content": job["system"]}, {"role": "user", "content": p["text"]}] for p in job["prompts"]]
    seeds, size, slowest = job["seeds"], engine["chunk"], 0
    for at in range(0, len(seeds), size):
        if time.time() - started + 1.2 * slowest > engine["seconds"]:
            print(f"out of time: {len(seeds) - at} learners left for the next run", flush=True)
            break
        chunk = seeds[at:at + size]
        asked = [(p["id"], c, s) for s in chunk for p, c in zip(job["prompts"], chats)]
        t = time.time()
        answers = llm.chat([c for _, c, _ in asked], [SamplingParams(seed=s, **sampling) for _, _, s in asked], use_tqdm=False)
        seconds = time.time() - t
        slowest = max(slowest, seconds)
        rows = [{"prompt": i, "seed": s, "tokens_in": len(a.prompt_token_ids), "tokens_out": len(a.outputs[0].token_ids),
                 "finish": a.outputs[0].finish_reason, "text": a.outputs[0].text} for (i, _, s), a in zip(asked, answers)]
        head = {"job": job["sha"], "model": model["id"], "revision": model["revision"], "sampling": sampling, "seeds": chunk,
                "engine": f"vllm {vllm.__version__}", "device": device, "dtype": dtype, "gpus": engine["gpus"] if device == "cuda" else 0,
                "seconds": round(seconds, 1), "tokens_in": sum(r["tokens_in"] for r in rows), "tokens_out": sum(r["tokens_out"] for r in rows)}
        name = os.path.join(out, f"{model['name']}-{chunk[0]:04d}.jsonl.gz")
        with open(name + ".part", "wb") as f, gzip.GzipFile(filename="", fileobj=f, mode="wb", mtime=0) as z:
            z.write("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in [head, *rows]).encode("utf-8", "replace"))
        os.replace(name + ".part", name)
        print(f"learners {chunk[0]} to {chunk[-1]}: {len(rows)} answers, {head['tokens_out']} tokens, {seconds:.0f}s, "
              f"{head['tokens_out'] / seconds:.0f} tokens a second", flush=True)


if __name__ == "__main__":  # vLLM starts one process per GPU, and each of them reads this file
    main(*sys.argv[1:])
