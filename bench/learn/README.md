# Learning tock by trying

[bench/train](../train/README.md) taught an open model tock by copying right programs. Practice helped, twice as much practice did not help more, and
TypeScript stayed ahead. This test asks a different question: does a model learn more from the programs it got right **itself**?

**No result yet.** The rules are in [learn.json](learn.json) and were pushed before any GPU ran.

## The test

One open model, Qwen2.5-Coder-7B, in three versions:

| Version | What it learns |
|---|---|
| start | Copies 600 right programs that gpt-oss-20b wrote |
| try | Goes on from start. In each of two rounds it tries 480 new tasks, eight times each. The grader runs every program, and it learns only the right ones |
| copy | Goes on from start. In each round it learns gpt-oss-20b's right programs for the same 480 tasks |

- **Equal amounts.** In a round both learn the same number of programs, two a task at most, with the same settings.
- **The exam.** 407 tasks held out of all practice by a hash of their id, eight tries each. This model has never sat them.
- **The rule.** Trying wins only if it is ahead of copying and ahead of start, each at p < 0.05 on an exact sign-flip test paired by task. Anything else is a loss.
- **If a stage does not finish,** there is no result and nothing is scored.

It is a smaller model than bench/train's 14B, because the machine is Kaggle's free one with two T4 GPUs. Its scores cannot be set beside that page's.
The own programs are of tasks the model can already solve now and then, and the copied ones can be of harder tasks. That is part of what is compared,
so each round records how many tasks each version learned from.

## Run it

```sh
npm ci --prefix site --ignore-scripts
node --test bench/test/learn.test.mjs
DRY=1 python3 bench/learn/job.py /tmp/work /tmp/out   # every step with a tiny model, no GPU needed
```

`job.py` runs the whole test on one machine and goes through every step with the tiny model first. `step.mjs` splits the tasks and grades the tries,
`learn.py` trains, `ask.py` asks, and `grade.mjs` grades the exam afterwards, on another machine.

The dry run passed on a 4-core CPU in 33 minutes on Dec 26 2026. It shows that the steps work, not that anything is learned. Its tiny model solves nothing, so one of its two tries at each task is swapped for a
right program. Without a GPU it also leaves out vLLM and the 4-bit weights, which only the real machine tests.

Programs a model wrote run in bubblewrap. Kaggle does not allow that, so there they run in the grader's own jail alone: Node's permission model with no
files, no other processes and no network, and eight seconds a run. That path gave all 407 exam tasks the same
scores as bubblewrap on 3,256 saved answers of bench/train. Before each round the grader must pass known right programs and fail wrong ones.
