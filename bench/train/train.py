"""Trains one LoRA adapter on one language's programs. Only the answers are learned, never the guide or the tasks.

    python train.py <train.jsonl> <adapter folder> <model> <revision> [--steps N]
"""
import json, sys
from pathlib import Path

import torch
from datasets import Dataset
from peft import LoraConfig
from transformers import AutoModelForCausalLM, AutoTokenizer
from trl import SFTConfig, SFTTrainer

rows, out, model, revision = sys.argv[1:5]
steps = int(sys.argv[sys.argv.index("--steps") + 1]) if "--steps" in sys.argv else -1
T = json.loads((Path(__file__).parent / "train.json").read_text())
gpu = torch.cuda.is_available()
tok = AutoTokenizer.from_pretrained(model, revision=revision)


def tokens(messages: list) -> dict:
    """A chat as tokens. What is not an answer gets the label -100, which the loss skips."""
    ids, labels, done = [], [], ""
    for i, m in enumerate(messages):
        if m["role"] != "assistant":
            continue
        for text, learn in ((tok.apply_chat_template(messages[:i], tokenize=False, add_generation_prompt=True), False), (tok.apply_chat_template(messages[: i + 1], tokenize=False), True)):
            assert text.startswith(done), "the chat template changed earlier text"
            new = tok(text[len(done):], add_special_tokens=False)["input_ids"]
            ids += new
            labels += new if learn else [-100] * len(new)
            done = text
    return {"input_ids": ids, "labels": labels}


data = Dataset.from_list([tokens(json.loads(l)["messages"]) for l in open(rows, encoding="utf-8")])
longest = max(len(x) for x in data["input_ids"])
assert longest <= T["max_length"], f"a chat of {longest} tokens would be cut"
lm = AutoModelForCausalLM.from_pretrained(model, revision=revision, dtype=torch.bfloat16 if gpu else torch.float32, attn_implementation="sdpa",
                                          device_map={"": 0} if gpu else None)  # straight to the GPU: the machine has little memory of its own
trainer = SFTTrainer(
    model=lm, processing_class=tok, train_dataset=data,
    peft_config=LoraConfig(r=T["lora"]["r"], lora_alpha=T["lora"]["alpha"], lora_dropout=T["lora"]["dropout"], target_modules="all-linear", task_type="CAUSAL_LM"),
    args=SFTConfig(output_dir=out, num_train_epochs=T["epochs"], max_steps=steps, learning_rate=T["learning_rate"], lr_scheduler_type="cosine", warmup_steps=0.05,
                   per_device_train_batch_size=T["batch"], gradient_accumulation_steps=T["accumulate"], gradient_checkpointing=True, max_length=T["max_length"],
                   bf16=gpu, use_cpu=not gpu, logging_steps=5, save_strategy="no", report_to="none", seed=1))
learned = sum(1 for x in trainer.train_dataset["labels"] for t in x if t != -100)
print("chats", len(data), "longest", longest, "tokens", sum(len(x) for x in data["input_ids"]), "learned", learned, flush=True)
trainer.train()
trainer.save_model(out)
Path(out, "log.json").write_text(json.dumps(trainer.state.log_history))
print("saved", out, flush=True)
