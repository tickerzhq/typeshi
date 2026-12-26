# Training one model on tock, and on TypeScript

Every model in the earlier tests met tock for the first time in its prompt and had years of TypeScript behind it. Here one open model,
Qwen2.5-Coder-14B, practised each language on the same tasks and then sat the same exam. It was done twice, the second time with twice the practice.
The rules of each round were pushed before its GPU ran ([train.json](train.json), [train-2.json](train-2.json)).

**Practice makes the model much better at tock. Twice as much practice made it no better again, and trained tock lost to trained TypeScript both times.**

## Round two: twice the practice

| Right, of 1,664 (208 new tasks, 8 tries each) | Before practice | After practice | Gain |
|---|---|---|---|
| tock, redesigned (g1b) | 535 (32.2%) | 753 (45.3%) | 13.1 points, p < 0.0001 |
| TypeScript | 707 (42.5%) | 870 (52.3%) | 9.8 points, p < 0.0001 |

- **The planned main comparison:** trained tock is 7.0 points behind trained TypeScript, p = 0.0005. TypeScript was ahead on 82 tasks, tock on 37.
- tock gained 3.3 points more than TypeScript. That is within noise here (p = 0.1788), so round one's finding that practice helps tock more did not repeat.
- Of the 117 answers between the two, 76 are programs that stopped with an error (127 in tock, 51 in TypeScript) and 44 are wrong values (783 against 739). TypeScript had 3 more that did not parse or were cut off.

Round one's 199 exam tasks were sat again, so only the amount of practice differs:

| Right, of 1,592 | After round one | After round two | Change |
|---|---|---|---|
| tock, redesigned (g1b) | 757 (47.6%) | 747 (46.9%) | -0.6 points, p = 0.678 |
| TypeScript | 869 (54.6%) | 881 (55.3%) | 0.8 points, p = 0.6079 |

On the 24 harder tasks, of 192, tock went from 6 (3.1%) to 10 (5.2%) and TypeScript from 11 (5.7%) to 17 (8.9%). Too few to tell the languages apart (p = 0.3105).

**What changed from round one.** Practice was 1,920 tasks and 3,896 programs a language, against 957 and 2,070. In round one a task was kept only if a TypeScript
program solved it. In round two a program in either language could keep it. That did not close the gap. On the 182 exam tasks that had a right program in
both languages, trained tock got 737 and trained TypeScript 845, of 1,456.

**Limits.** 22 of the 208 exam tasks had no right tock program when they were made, and 4 had no right TypeScript one. 47 share a name, not their wording, with a practice task.
The plan was for more practice, and the batches ran out of time at about twice. It is still one model, trained once a round in each language, and tasks written by one other model.
The GPU cost 9.23 USD at most and the practice 11.50.

## Round one

| Right, of 1,592 (199 new tasks, 8 tries each) | Before practice | After practice | Gain |
|---|---|---|---|
| tock, redesigned (g1b) | 532 (33.4%) | 757 (47.6%) | 14.1 points, p < 0.0001 |
| TypeScript | 737 (46.3%) | 869 (54.6%) | 8.3 points, p < 0.0001 |

- **The planned main comparison:** trained tock is 7.0 points behind trained TypeScript, p = 0.0004. TypeScript was ahead on 80 tasks, tock on 42.
- Before practice the gap was 12.9 points. tock gained 5.8 points more than TypeScript, p = 0.0104.
- Most of tock's gain is programs that run at all. 353 stopped with an error before practice and 132 after. Wrong answers barely moved, 703 and 701.
- After practice, the model writing tock was level with the unpractised model writing TypeScript, 757 against 737. That comparison was not planned and has no test.

| Right, of 192 (the 24 harder tasks of [bench/loop](../loop/README.md)) | Before practice | After practice |
|---|---|---|
| tock, redesigned (g1b) | 3 (1.6%) | 12 (6.3%) |
| TypeScript | 7 (3.6%) | 26 (13.5%) |

These are too hard for this model to tell the languages apart (p = 0.0977 between the trained two). On them TypeScript gained more, 9.9 points against 4.7, also within noise.

### How it was done

- **Practice.** gpt-oss-20b wrote new tasks with solutions. A task was kept when a separately written TypeScript program agreed with the solution on every input.
  1,237 were kept. 957 with a right program in both languages were trained on: 2,070 programs a language, the same tasks in the same order.
- **Training.** LoRA, one pass, the same settings for both, on one rented GPU (6.05 USD at most, exams included). Only the programs were learned from, not the tasks or the guide to the language.
- **Exam.** 199 tasks held out by a hash of their id, and never trained on. A program counts if it is right on every hidden input, in one try. The tests are exact
  sign-flip tests paired by task. The p values other than the main one are not corrected for their number.
- **Checks.** No held-out task is in the practice. `node bench/train/grade.mjs` grades the 7,136 saved answers again, and a second machine gave the same file.

### What it does not show

- **The tasks lean towards TypeScript.** Each was kept because some TypeScript program solved it. Nothing like that was asked of tock: 18 of the 199 had no right tock
  program when they were made. On the other 181 trained tock is still behind, 743 against 836 of 1,448.
- It is one model, trained once in each language. Another training run could land some points away, and the p values do not cover that.
- The practice and the 199 exam tasks were written by the same model, so they are alike.
- 2,070 programs is little. Round two asked whether twice as many closes the gap. It did not.
- The plan was changed once, before any GPU ran: eight programs a chat and one pass, to fit six hours.

`runs/` and `runs-2/` hold the tasks, every practice program, every exam answer and the training logs. `ROUND=2 node bench/train/grade.mjs` grades the 10,608 answers of round two. `prep.mjs` builds the chats, `train.py` and `ask.py` run on the GPU.
