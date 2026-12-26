"""Teaches one LoRA adapter from chats. Only the answers are learned, never the guide or the tasks.

    python learn.py <chats.jsonl> <adapter to write> <model> <revision> [--from adapter] [--steps N]

On a GPU the model is held in 4 bits, so that 7 billion weights and a long chat fit on one T4.
"""
import json, math, sys, time
from pathlib import Path

import torch
from peft import LoraConfig, PeftModel, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

rows, out, model, revision = sys.argv[1:5]
opt = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
L = json.loads((Path(__file__).parent / "learn.json").read_text())
gpu = torch.cuda.is_available()
at = "cuda:0" if gpu else "cpu"
torch.manual_seed(1)
tok = AutoTokenizer.from_pretrained(model, revision=revision)


def tokens(messages: list) -> tuple[list[int], list[bool]]:
    """A chat as tokens, and which of them are answers."""
    ids, answer, done = [], [], ""
    for i, m in enumerate(messages):
        if m["role"] != "assistant":
            continue
        for text, learn in ((tok.apply_chat_template(messages[:i], tokenize=False, add_generation_prompt=True), False), (tok.apply_chat_template(messages[: i + 1], tokenize=False), True)):
            assert text.startswith(done), "the chat template changed earlier text"
            new = tok(text[len(done):], add_special_tokens=False)["input_ids"]
            ids += new
            answer += [learn] * len(new)
            done = text
    return ids, answer


data = [tokens(json.loads(l)["messages"]) for l in open(rows, encoding="utf-8")]
assert data, "nothing to learn"
longest = max(len(i) for i, _ in data)
assert longest <= L["max_length"], f"a chat of {longest} tokens is too long"
kind = dict(quantization_config=BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_use_double_quant=True, bnb_4bit_compute_dtype=torch.float16), dtype=torch.float16, device_map={"": 0}) if gpu else dict(dtype=torch.float32)
lm = AutoModelForCausalLM.from_pretrained(model, revision=revision, attn_implementation="sdpa", **kind)
lm.config.use_cache = False
lm.requires_grad_(False)
lm.gradient_checkpointing_enable(gradient_checkpointing_kwargs={"use_reentrant": False})
lm.enable_input_require_grads()
c = L["lora"]
lm = PeftModel.from_pretrained(lm, opt("--from"), is_trainable=True) if opt("--from") else get_peft_model(lm, LoraConfig(r=c["r"], lora_alpha=c["alpha"], lora_dropout=c["dropout"], target_modules="all-linear", task_type="CAUSAL_LM"))
weights = [p for p in lm.parameters() if p.requires_grad]
assert weights, "no weight would learn"
for p in weights:
    p.data = p.data.float()
before = [p.detach().clone().cpu() for p in weights]
order = torch.randperm(len(data)).tolist()[: int(opt("--steps") or 10**9)]
warm = max(1, round(0.05 * len(order)))
best = torch.optim.AdamW(weights, lr=L["learning_rate"], weight_decay=0.0)
rate = torch.optim.lr_scheduler.LambdaLR(best, lambda s: (s + 1) / warm if s < warm else 0.5 * (1 + math.cos(math.pi * (s - warm) / max(1, len(order) - warm))))
scale = torch.amp.GradScaler(at.split(":")[0], enabled=gpu)
lm.train()
log, t0, seen, skipped = [], time.time(), 0, 0
for s, n in enumerate(order):
    ids, answer = data[n]
    x = torch.tensor([ids], device=at)
    # The word before each answer token predicts it. Only those rows of the output are made: all of them would not fit.
    spot = torch.tensor([i for i in range(len(ids) - 1) if answer[i + 1]], device=at)
    with torch.autocast(at.split(":")[0], dtype=torch.float16, enabled=gpu):
        guess = lm(input_ids=x, logits_to_keep=spot, use_cache=False).logits[0]
    loss = torch.nn.functional.cross_entropy(guess.float(), x[0, spot + 1])
    assert torch.isfinite(loss), f"the loss is {loss.item()} at step {s}"
    scale.scale(loss).backward()
    scale.unscale_(best)
    norm = torch.nn.utils.clip_grad_norm_(weights, 1.0)
    skipped += not torch.isfinite(norm)
    scale.step(best)
    scale.update()
    best.zero_grad(set_to_none=True)
    rate.step()
    seen += len(ids)
    log.append({"step": s, "chat": n, "tokens": len(ids), "learned": len(spot), "loss": round(loss.item(), 4)})
    if s % 10 == 0 or s == len(order) - 1:
        print(f"step {s + 1}/{len(order)} loss {loss.item():.4f} {seen / (time.time() - t0):.0f} tokens a second", flush=True)
moved = sum(float((p.detach().cpu() - b).abs().sum()) for p, b in zip(weights, before))
assert moved > 0, "nothing was learned: no weight moved"
assert skipped <= max(4, len(order) // 10), f"{skipped} of {len(order)} steps were skipped"
lm.save_pretrained(out)
Path(out, "log.json").write_text(json.dumps({"chats": len(data), "steps": len(order), "tokens": seen, "learned": sum(r["learned"] for r in log), "longest": longest, "skipped": skipped, "seconds": round(time.time() - t0), "rows": log}))
print("saved", out, flush=True)
