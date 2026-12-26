"""Asks one model, with or without an adapter, every task of one language's exam, several times.

    python ask.py <exam.jsonl> <answers.jsonl> <cell> <model> <revision> [--adapter folder] [--limit N]
"""
import json, sys
from pathlib import Path

if __name__ == "__main__":  # vLLM starts its workers by loading this file again
    from vllm import LLM, SamplingParams
    from vllm.lora.request import LoRARequest

    exam, out, cell, model, revision = sys.argv[1:6]
    opt = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
    T = json.loads((Path(__file__).parent / "train.json").read_text())
    rows = [json.loads(l) for l in open(exam, encoding="utf-8")]
    # The untrained model has already sat the last round's exam.
    rows = [r for r in rows if not (r["set"] == "old" and cell.startswith("base-"))][: int(opt("--limit") or 10**9)]
    lm = LLM(model, revision=revision, max_model_len=12288, enable_prefix_caching=True, enable_lora=bool(opt("--adapter")), max_lora_rank=T["lora"]["r"], seed=1)
    s = T["sampling"]
    got = lm.chat([[{"role": "system", "content": r["system"]}, {"role": "user", "content": r["text"]}] for r in rows],
                  SamplingParams(n=T["learners"], temperature=s["temperature"], top_p=s["top_p"], max_tokens=s["max_tokens"], seed=1),
                  lora_request=LoRARequest("a", 1, opt("--adapter")) if opt("--adapter") else None, use_tqdm=False)
    with open(out, "w", encoding="utf-8") as f:
        for r, g in zip(rows, got):
            for i, o in enumerate(g.outputs):
                f.write(json.dumps({"cell": cell, "set": r["set"], "task": r["task"], "learner": i + 1, "finish": o.finish_reason, "tokens_out": len(o.token_ids), "text": o.text}, ensure_ascii=False) + "\n")
    print(cell, len(rows), "tasks,", sum(len(g.outputs) for g in got), "answers", flush=True)
