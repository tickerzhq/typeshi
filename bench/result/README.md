# Learning tock from what its own programs do

A model writes tock programs, the interpreter runs them on hidden inputs, and the model learns from which were right.
[bench/train](../train/README.md) taught a model by copying right programs, and twice as many gave no further gain. This asks whether the result teaches what copying does not.

**No GPU run has finished yet, so there is no result.** The rule is [result.json](result.json). It was committed before the first training step.
The whole job has run once on four CPU cores, on 2026-12-26 in 16 minutes, with a 0.5B model and six tasks. That shows the steps work and nothing else:
in tock that model wrote no right program, so there was nothing to learn from.
The learning step was checked apart: the 0.5B model practised two easy TypeScript tasks over and over, taught by the reward alone, and its right programs went
from 1, 0 and 1 of 32 in the first three rounds to 13, 16 and 15 in the last three.

**Known before the run:** untrained, the 1.5B model wrote no right tock program in 64 tries on practice tasks, and 58 of them stopped with an error. In TypeScript it wrote 7 of 96.
Learning from results needs some right programs to start from, so in tock all depends on what copying gives it first.

A neighbouring test, [pull request 149](https://github.com/tickerzhq/tock/pull/149), asks this of a 7B model in tock alone. There the model learns from its right programs only, and
the arms get the same number of programs. Here it learns from right and wrong ones, the arms get the same GPU time, and TypeScript is trained beside tock.

## The test

One small open model, Qwen2.5-Coder-1.5B, first copies 3,896 right programs once through. From there it goes on in two ways for the same time on the same kind of GPU:

- **copy**: it copies the same programs again, in new orders.
- **result**: it writes 16 programs for a task, they are run, and it learns from which were right.

Then each sits an exam of 406 tasks never practised, four tries at each. A program counts when it is right on every hidden input. All of it is done in tock and, apart, in TypeScript.

**It passes if, in tock, result beats copy and also beats the model it started from, each by 3 points or more with p < 0.05.** The second is there so that more copying making a model worse is no win for results.

## Ways to be paid without solving the task

`holes.mjs` tried these on the tasks before any training, and `bench/test/result.test.mjs` keeps them shut:

| Tried | Paid |
|---|---|
| Nine programs that never read the rules (one fixed answer, the shown examples by heart, the input back, its sum and so on), on all 2,551 tasks | 1 task, by the sum of its input. It is off the exam |
| Eight programs that go for the grader (a changed `JSON`, a climb out of the context, looking for the answers, never ending and so on), on 52 tasks | None |
| Right programs with one small thing broken, 7,083 | 1,374. On new inputs 79 of them are wrong, 1.1% of all |
| Programs already graded right, 3,790 | 38 are wrong on new inputs, 1.0% |

So the reward is all or nothing, and the last two rows are why an exam program must also be right on three more draws of inputs.
Paying a little for programs that run, or that are nearly right, is known to teach a model to write empty ones ([Agnostics](https://arxiv.org/abs/2508.04865), section C.3).

After a run, up to 1,000 paid programs a language are graded again on new inputs. If more than 5 percent fail, the run is void.

## Run it

```
node bench/result/holes.mjs                       # the ways to be paid without solving
node --test bench/test/result.test.mjs            # the reward, the split and the frozen rule
python bench/test/result_model.py                 # model.py against the Hugging Face model (needs torch and transformers)
COMMIT=<commit> OUT=/tmp/out python bench/result/kaggle_job.py    # the whole job. Without a GPU, a rehearsal in minutes
node bench/result/grade.mjs <folder> --write      # the exam, graded at home in the box
```

- `prep.mjs` makes the job's data from round two of bench/train. `learn.py` copies, practises and sits the exam. `model.py` is the model, in plain PyTorch.
- `reward.mjs` grades while the model trains. The process that runs a program is given the inputs and never the right answers.
- Every prompt in a language starts with the same guide, about 3,800 tokens in tock. `model.py` reads it once for a batch, which is what makes this fit on a T4.
- `kaggle_job.py` gets the code and tasks from this repository at one commit, and Node by its hash. Each language has one of the two T4s.
  A job takes about 7.5 hours. Kaggle stops it at 9.

## What it will not show

- It is one small model. Its scores are not to be set beside the 14B model's in bench/train.
- One run a language. The p values cover the tasks, not another training run landing elsewhere.
- The exam tasks and the practice were written by the same model, so they are alike.
- The published runs this follows tried far more programs, about 150,000. A miss here may be a matter of time on the GPU.
