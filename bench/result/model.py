"""Qwen2.5 in plain PyTorch with one LoRA adapter, for training and for sampling. No other training library.

Every prompt in a language begins with the same few thousand tokens, the guide to the language. Here they are read once
for a whole batch and not once for each answer. The numbers are the ones a separate pass for each answer gives:
bench/test/result_model.py holds this file to the Hugging Face model.
"""
import json, math
from pathlib import Path

import torch
import torch.nn.functional as F
from safetensors.torch import load_file, save_file
from torch.utils.checkpoint import checkpoint

PARTS = {"self_attn": ("q_proj", "k_proj", "v_proj", "o_proj"), "mlp": ("gate_proj", "up_proj", "down_proj")}


class Model:
    def __init__(self, folder: str, device: str, dtype: torch.dtype, rank: int, alpha: int, seed: int = 1):
        c = json.loads(Path(folder, "config.json").read_text())
        assert c["model_type"] == "qwen2" and not c.get("use_sliding_window"), "only the Qwen2 shape is written here"
        self.w = {}
        for f in sorted(Path(folder).glob("*.safetensors")):
            self.w.update({k: v.to(device, dtype) for k, v in load_file(f).items()})
        self.layers, self.heads, self.kv, self.eps = c["num_hidden_layers"], c["num_attention_heads"], c["num_key_value_heads"], c["rms_norm_eps"]
        self.dim, self.device, self.dtype = c["hidden_size"] // c["num_attention_heads"], device, dtype
        self.head = self.w.get("lm_head.weight", self.w["model.embed_tokens.weight"])
        theta = c.get("rope_theta") or c["rope_parameters"]["rope_theta"]
        self.inv = 1.0 / theta ** (torch.arange(0, self.dim, 2, device=device).float() / self.dim)
        # B starts at zero, so a new adapter changes nothing.
        self.scale, g, self.lora = alpha / rank, torch.Generator().manual_seed(seed), {}
        for i in range(self.layers):
            for part, names in PARTS.items():
                for n in names:
                    out, inp = self.w[f"model.layers.{i}.{part}.{n}.weight"].shape
                    a = (torch.rand(rank, inp, generator=g) * 2 - 1) * math.sqrt(3.0 / inp) / math.sqrt(3.0)
                    self.lora[f"{i}.{n}.a"] = a.to(device).requires_grad_()
                    self.lora[f"{i}.{n}.b"] = torch.zeros(out, rank, device=device, requires_grad=True)

    def params(self) -> list:
        return list(self.lora.values())

    def state(self) -> dict:
        return {k: v.detach().cpu().clone() for k, v in self.lora.items()}

    def restore(self, state: dict) -> None:
        with torch.no_grad():
            for k, v in self.lora.items():
                v.copy_(state[k])

    def save(self, path: str) -> None:
        save_file({k: v.half() for k, v in self.state().items()}, path)

    def _norm(self, x, name):
        y = x.float()
        return (y * torch.rsqrt(y.pow(2).mean(-1, keepdim=True) + self.eps)).to(x.dtype) * self.w[name]

    def _lin(self, x, i, part, n):
        k = f"model.layers.{i}.{part}.{n}"
        a, b = self.lora[f"{i}.{n}.a"].to(x.dtype), self.lora[f"{i}.{n}.b"].to(x.dtype)
        return F.linear(x, self.w[k + ".weight"], self.w.get(k + ".bias")) + F.linear(F.linear(x, a), b) * self.scale

    def _mlp(self, x, i):
        return self._lin(F.silu(self._lin(x, i, "mlp", "gate_proj")) * self._lin(x, i, "mlp", "up_proj"), i, "mlp", "down_proj")

    def _turn(self, pos):
        """The rotary angles of some positions, broadcast over heads."""
        a = pos.float()[..., None] * self.inv
        a = torch.cat((a, a), -1).unsqueeze(-3)
        return a.cos().to(self.dtype), a.sin().to(self.dtype)

    @staticmethod
    def _rotate(x, turn):
        h = x.shape[-1] // 2
        return x * turn[0] + torch.cat((-x[..., h:], x[..., :h]), -1) * turn[1]

    def _qkv(self, x, i, turn):
        b, n, _ = x.shape
        f = lambda name, heads: self._lin(x, i, "self_attn", name).view(b, n, heads, self.dim).transpose(1, 2)
        return self._rotate(f("q_proj", self.heads), turn), self._rotate(f("k_proj", self.kv), turn), f("v_proj", self.kv)

    # Training: one long row that holds a tree. The guide first, then each task, then the answers to it.
    def _layer(self, x, i, turn, mask):
        h = self._norm(x, f"model.layers.{i}.input_layernorm.weight")
        q, k, v = self._qkv(h, i, turn)
        r = self.heads // self.kv
        y = F.scaled_dot_product_attention(q, k.repeat_interleave(r, 1), v.repeat_interleave(r, 1), attn_mask=mask)
        x = x + self._lin(y.transpose(1, 2).reshape(x.shape), i, "self_attn", "o_proj")
        return x + self._mlp(self._norm(x, f"model.layers.{i}.post_attention_layernorm.weight"), i)

    def logprobs(self, prefix: list, tasks: list, temperature: float = 1.0) -> list:
        """tasks: [(task tokens, [answer tokens, ...]), ...]. For each task and answer, the log probability of its tokens.

        An answer sees the guide, its own task and itself, at the positions it would have alone.
        """
        ids, pos, seg, at, want = list(prefix), list(range(len(prefix))), [(0, len(prefix), ())], [], []
        for t, answers in tasks:
            s = len(ids)
            ids += t
            pos += range(len(prefix), len(prefix) + len(t))
            seg.append((s, len(ids), ((0, len(prefix)),)))
            for a in answers:
                e, first = len(ids), len(prefix) + len(t)
                ids += a[:-1]
                pos += range(first, first + len(a) - 1)
                seg.append((e, len(ids), ((0, len(prefix)), (s, s + len(t)))))
                at += [s + len(t) - 1, *range(e, len(ids))]
                want += a
        n, d = len(ids), self.device
        mask = torch.zeros(n, n, dtype=torch.bool, device=d)
        for a, b, sees in seg:
            mask[a:b, a:b] = torch.ones(b - a, b - a, dtype=torch.bool, device=d).tril()
            for p, q in sees:
                mask[a:b, p:q] = True
        x = F.embedding(torch.tensor([ids], device=d), self.w["model.embed_tokens.weight"])
        turn = self._turn(torch.tensor([pos], device=d))
        for i in range(self.layers):
            x = checkpoint(self._layer, x, i, turn, mask[None, None], use_reentrant=False)
        x = self._norm(x[0, torch.tensor(at, device=d)], "model.norm.weight")
        want = torch.tensor(want, device=d)
        score = lambda h, w: -F.cross_entropy(F.linear(h, self.head).float() / temperature, w, reduction="none")
        lp = torch.cat([checkpoint(score, h, w, use_reentrant=False) for h, w in zip(x.split(512), want.split(512))])
        parts = iter(lp.split([len(a) for _, answers in tasks for a in answers]))
        return [[next(parts) for _ in answers] for _, answers in tasks]

    # Sampling: the guide is held once, and every row looks at the same copy of it.
    def _step(self, x, i, turn, shared, own, seen):
        """x: rows of new tokens. shared: the guide's keys and values. own: each row's. seen: what each may look at of its own."""
        b, n, _ = x.shape
        q, k, v = self._qkv(self._norm(x, f"model.layers.{i}.input_layernorm.weight"), i, turn)
        if own is not None:
            k, v = torch.cat((own[0], k), 2), torch.cat((own[1], v), 2)
        r, h = self.heads // self.kv, self.kv
        q = q.reshape(b, h, r * n, self.dim) / math.sqrt(self.dim)
        mine = (q @ k.transpose(2, 3)).float().masked_fill(~seen.repeat(1, r, 1)[:, None], -math.inf)
        if shared is None:
            p = mine.softmax(-1).to(x.dtype)
            y = p @ v
        else:
            flat = q.transpose(0, 1).reshape(h, b * r * n, self.dim)
            guide = (flat @ shared[0][0].transpose(1, 2)).view(h, b, r * n, -1).transpose(0, 1).float()
            p = torch.cat((guide, mine), -1).softmax(-1).to(x.dtype)
            size = guide.shape[-1]
            y = (p[..., :size].transpose(0, 1).reshape(h, b * r * n, size) @ shared[1][0]).view(h, b, r * n, self.dim).transpose(0, 1) + p[..., size:] @ v
        y = y.reshape(b, self.heads, n, self.dim).transpose(1, 2).reshape(b, n, -1)
        x = x + self._lin(y, i, "self_attn", "o_proj")
        return x + self._mlp(self._norm(x, f"model.layers.{i}.post_attention_layernorm.weight"), i), (k, v)

    @torch.no_grad()
    def read(self, prefix: list) -> list:
        """The guide's keys and values, a layer at a time."""
        n, d = len(prefix), self.device
        x, turn = F.embedding(torch.tensor([prefix], device=d), self.w["model.embed_tokens.weight"]), self._turn(torch.arange(n, device=d)[None])
        seen, out = torch.ones(1, n, n, dtype=torch.bool, device=d).tril(), []
        for i in range(self.layers):
            x, kv = self._step(x, i, turn, None, None, seen)
            out.append(kv)
        return out

    @torch.no_grad()
    def sample(self, prefix: list, tasks: list, each: int, stop: set, most: int, temperature: float, top_p: float, rng: torch.Generator) -> list:
        """`each` answers to every task: [[(tokens, finished), ...], ...]."""
        d, guide, P = self.device, self.read(prefix), len(prefix)
        rows, wide = len(tasks), max(map(len, tasks))
        size = torch.tensor([len(t) for t in tasks], device=d)
        ids = torch.tensor([t + [0] * (wide - len(t)) for t in tasks], device=d)
        real = torch.arange(wide, device=d)[None] < size[:, None]
        tril, turn, last, own = torch.ones(wide, wide, dtype=torch.bool, device=d).tril()[None], self._turn(P + torch.arange(wide, device=d)[None]), [], []
        for part in torch.arange(rows, device=d).split(8):  # every token of a task looks at the whole guide, so a few tasks at a time
            x, kvs = F.embedding(ids[part], self.w["model.embed_tokens.weight"]), []
            for i in range(self.layers):
                x, kv = self._step(x, i, turn, guide[i], None, tril & real[part][:, None])
                kvs.append(kv)
            last.append(x[torch.arange(len(part), device=d), size[part] - 1])
            own.append(kvs)
        own = [tuple(torch.cat([o[i][j] for o in own]) for j in (0, 1)) for i in range(self.layers)]
        many = lambda t: t.repeat_interleave(each, 0)
        own, real, size, x = [(many(k), many(v)) for k, v in own], many(real), many(size), many(torch.cat(last))
        live, out = torch.arange(rows * each, device=d), [[[], False] for _ in range(rows * each)]
        history = []
        ends = torch.tensor(sorted(stop), device=d)
        over = torch.zeros(len(live), dtype=torch.bool, device=d)
        flush = lambda: [out[r][0].extend(col) for r, col in zip(live.tolist(), torch.stack(history, 1).tolist())] if history else None
        for step in range(most):
            logits = F.linear(self._norm(x, "model.norm.weight"), self.head).float() / temperature
            top, idx = logits.topk(min(1024, logits.shape[-1]), -1)  # the nucleus of a peaked distribution lies well inside
            p = (top - logits.logsumexp(-1, keepdim=True)).exp()
            p = p.masked_fill(p.cumsum(-1) - p > top_p, 0)
            new = idx.gather(1, torch.multinomial(p, 1, generator=rng))[:, 0]
            history.append(new)
            over |= torch.isin(new, ends)
            if step % 16 == 15 or step == most - 1:  # asking the GPU how many are done costs time, so not at every token
                done = int(over.sum())
                if done == len(live) or done * 4 >= len(live):
                    flush()
                    history, keep = [], (~over).nonzero()[:, 0]
                    if not len(keep):
                        break
                    live, new, over, size, real = live[keep], new[keep], over[keep], size[keep], real[keep]
                    own = [(k[keep], v[keep]) for k, v in own]
            real = torch.cat((real, torch.ones(len(live), 1, dtype=torch.bool, device=d)), 1)
            turn = self._turn((P + size)[:, None])
            size = size + 1
            x = F.embedding(new[:, None], self.w["model.embed_tokens.weight"])
            for i in range(self.layers):
                x, own[i] = self._step(x, i, turn, guide[i], own[i], real[:, None])
            x = x[:, 0]
        else:
            flush()
        for o in out:  # what was written after the end, while others in the batch went on, is not part of the answer
            cut = next((j for j, t in enumerate(o[0]) if t in stop), None)
            o[:] = (o[0], False) if cut is None else (o[0][: cut + 1], True)
        return [[tuple(o) for o in out[r * each: (r + 1) * each]] for r in range(rows)]
