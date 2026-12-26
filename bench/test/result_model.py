"""Holds bench/result/model.py to the Hugging Face model, on a random tiny Qwen2.   python bench/test/result_model.py"""
import sys, tempfile
from pathlib import Path

import torch
from transformers import Qwen2Config, Qwen2ForCausalLM

sys.path.insert(0, str(Path(__file__).parents[1] / "result"))
from model import Model

torch.manual_seed(0)
with tempfile.TemporaryDirectory() as d:
    hf = Qwen2ForCausalLM(Qwen2Config(vocab_size=97, hidden_size=48, intermediate_size=96, num_hidden_layers=3, num_attention_heads=6, num_key_value_heads=2, tie_word_embeddings=True)).eval()
    hf.save_pretrained(d)
    m = Model(d, "cpu", torch.float32, 4, 8)
draw = lambda n: torch.randint(1, 97, (n,)).tolist()
prefix, tasks = draw(20), [(draw(7), [draw(5), draw(9)]), (draw(3), [draw(1), draw(6), draw(4)])]


def alone(t: list, a: list) -> torch.Tensor:
    with torch.no_grad():
        lp = hf(torch.tensor([prefix + t + a])).logits[0].log_softmax(-1)
    s = len(prefix) + len(t)
    return lp[torch.arange(s - 1, s + len(a) - 1), torch.tensor(a)]


# 1. Answers that share a guide in one pass score as each does alone.
for (t, answers), got in zip(tasks, m.logprobs(prefix, tasks)):
    for a, g in zip(answers, got):
        assert torch.allclose(alone(t, a), g, atol=1e-4), "shared guide"
# 2. The adapter gets a gradient, B first, because it starts at zero.
sum(g.sum() for x in m.logprobs(prefix, tasks) for g in x).backward()
assert all(v.grad is not None for v in m.params()) and m.lora["0.q_proj.b"].grad.abs().sum() > 0
with torch.no_grad():
    for k, v in m.lora.items():
        v += torch.randn_like(v) * 0.05
# 3. With the adapter changed, a greedy sample is the most likely token at every step by the training pass. The two ways of reading agree.
got = m.sample(prefix, [t for t, _ in tasks], 2, {0}, 40, 1e-4, 1.0, torch.Generator().manual_seed(1))
for (t, _), rows in zip(tasks, got):
    assert rows[0][0] == rows[1][0] and len(rows[0][0]) <= 40
    lp = m.logprobs(prefix, [(t, [rows[0][0]])], 1e-4)[0][0]
    assert lp.min() > -0.7, f"sampling and training read differently: {lp.min()}"
# Many tasks at once are read a few at a time, and each still gets the answer it gets alone.
lots = [draw(2 + n % 5) for n in range(19)]
one = [m.sample(prefix, [t], 1, {0}, 20, 1e-4, 1.0, torch.Generator().manual_seed(1))[0][0][0] for t in lots]
assert [r[0][0] for r in m.sample(prefix, lots, 1, {0}, 20, 1e-4, 1.0, torch.Generator().manual_seed(1))] == one, "tasks read together differ from tasks read alone"
# 4. Sampling follows the model's distribution: the first token of 40,000 draws, and rows that end stop there.
t = tasks[0][0]
rows = m.sample(prefix, [t], 40000, set(range(1, 97)), 3, 1.0, 1.0, torch.Generator().manual_seed(2))[0]
assert all(len(r[0]) == 1 and r[1] for r in rows if r[0][0]), "an answer goes on after its end"
want = torch.stack([m.logprobs(prefix, [(t, [[k]])])[0][0][0] for k in range(97)]).exp().detach()
seen = torch.bincount(torch.tensor([r[0][0] for r in rows]), minlength=97) / len(rows)
assert (seen - want).abs().max() < 0.01, (seen - want).abs().max()
print("model.py reads, learns and samples as it should")
