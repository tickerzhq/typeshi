"""Trains one LoRA adapter on one language's programs. Only the program is learned, never the prompt.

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
data = Dataset.from_list([{k: json.loads(l)[k] for k in ("prompt", "completion")} for l in open(rows, encoding="utf-8")])
tok = AutoTokenizer.from_pretrained(model, revision=revision)
lm = AutoModelForCausalLM.from_pretrained(model, revision=revision, dtype=torch.bfloat16 if gpu else torch.float32, attn_implementation="sdpa")
trainer = SFTTrainer(
    model=lm, processing_class=tok, train_dataset=data,
    peft_config=LoraConfig(r=T["lora"]["r"], lora_alpha=T["lora"]["alpha"], lora_dropout=T["lora"]["dropout"], target_modules="all-linear", task_type="CAUSAL_LM"),
    args=SFTConfig(output_dir=out, num_train_epochs=T["epochs"], max_steps=steps, learning_rate=T["learning_rate"], lr_scheduler_type="cosine", warmup_steps=0.05,
                   per_device_train_batch_size=T["batch"], gradient_accumulation_steps=T["accumulate"], gradient_checkpointing=True, max_length=T["max_length"], completion_only_loss=True,
                   bf16=gpu, use_cpu=not gpu, logging_steps=5, save_strategy="no", report_to="none", seed=1))
first = trainer.train_dataset[0]
mask = first.get("completion_mask") or first.get("labels")
print("examples", len(data), "longest", max(len(x) for x in trainer.train_dataset["input_ids"]), "learned tokens in the first", sum(1 for m in mask if m not in (0, -100)), "of", len(first["input_ids"]), flush=True)
trainer.train()
trainer.save_model(out)
Path(out, "log.json").write_text(json.dumps(trainer.state.log_history))
print("saved", out, flush=True)
