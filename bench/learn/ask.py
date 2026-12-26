"""Asks one model a set of tasks several times, with any number of adapters.

    python ask.py <tasks.jsonl> <model> <revision> <tries> <cell=adapter=answers.jsonl>...

vLLM over every GPU of the machine. Without a GPU, plain transformers: that is for the dry run only.
"""
import json, sys
from pathlib import Path


def main() -> None:
    import torch

    exam, model, revision, tries = sys.argv[1:5]
    cells = [c.split("=") for c in sys.argv[5:]]
    here = Path(__file__).parent
    L = json.loads((here / "learn.json").read_text())
    s, n = L["sampling"], int(tries)
    rows = [json.loads(l) for l in open(exam, encoding="utf-8")]
    chats = [[{"role": "system", "content": r["system"]}, {"role": "user", "content": r["text"]}] for r in rows]
    if torch.cuda.is_available():
        from vllm import LLM, SamplingParams
        from vllm.lora.request import LoRARequest

        lm = LLM(model, revision=revision, dtype="half", max_model_len=8192, enable_prefix_caching=True, tensor_parallel_size=torch.cuda.device_count(),
                 gpu_memory_utilization=0.92, enable_lora=True, max_loras=1, max_lora_rank=L["lora"]["r"], seed=1)
        how = SamplingParams(n=n, temperature=s["temperature"], top_p=s["top_p"], max_tokens=s["max_tokens"], seed=1)

        def ask(i: int, adapter: str) -> list:
            return [[(o.finish_reason, len(o.token_ids), o.text) for o in g.outputs] for g in lm.chat(chats, how, lora_request=LoRARequest(cells[i][0], i + 1, adapter), use_tqdm=False)]
    else:
        from peft import PeftModel
        from transformers import AutoModelForCausalLM, AutoTokenizer

        tok = AutoTokenizer.from_pretrained(model, revision=revision)

        def ask(i: int, adapter: str) -> list:
            lm = PeftModel.from_pretrained(AutoModelForCausalLM.from_pretrained(model, revision=revision, dtype=torch.float32), adapter).eval()
            torch.manual_seed(1)
            got = []
            for c in chats:
                x = tok(tok.apply_chat_template(c, tokenize=False, add_generation_prompt=True), add_special_tokens=False, return_tensors="pt")
                with torch.no_grad():
                    ys = lm.generate(**x, do_sample=True, temperature=s["temperature"], top_p=s["top_p"], max_new_tokens=64, num_return_sequences=n)
                got.append([("length" if len(y) == 64 and y[-1] != tok.eos_token_id else "stop", len(y), tok.decode(y, skip_special_tokens=True)) for y in ys[:, x["input_ids"].shape[1]:]])
            return got

    for i, (cell, adapter, out) in enumerate(cells):
        got, part = ask(i, adapter), Path(out + ".part")
        with open(part, "w", encoding="utf-8") as f:
            for r, g in zip(rows, got, strict=True):
                for k, (finish, size, text) in enumerate(g):
                    f.write(json.dumps({"cell": cell, "set": r["set"], "task": r["task"], "learner": k + 1, "finish": finish, "tokens_out": size, "text": text}, ensure_ascii=False) + "\n")
        part.rename(out)
        print(cell, len(rows), "tasks,", sum(len(g) for g in got), "answers", flush=True)


if __name__ == "__main__":  # vLLM starts its workers by loading this file again
    main()
