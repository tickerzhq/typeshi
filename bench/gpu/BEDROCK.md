# Three open models as learners

**A redesigned language is not shown to help.** It more than doubled one model's score and left the other two where they were. By the rule frozen before the run that is "not shown". Run on 2026-12-25 on Amazon Bedrock: 50 learners of each model, 24 held-out tasks, five arms, 18,000 programs, about 15 USD.

| programs that work, of 1,200 | gpt-oss-20b | qwen3-coder-30b | ministral-3-8b |
|---|---|---|---|
| TypeScript (`ts`) | 687 (57.3%) | 291 (24.3%) | 84 (7.0%) |
| the starting language (`v0`) | 204 (17.0%) | 191 (15.9%) | 45 (3.8%) |
| the starting language, with notes (`notes`) | 181 (15.1%) | 132 (11.0%) | 45 (3.8%) |
| the redesigned language (`g1b`) | 444 (37.0%) | 193 (16.1%) | 51 (4.3%) |
| a scrambled primer (`scrambled`) | 0 | 0 | 0 |
| **`g1b` against `v0`** | **+20.0 points, p = 0.0001** | +0.2, p = 0.99 | +0.5, at the floor |
| `g1b` against `ts` | -20.3, p = 0.0001 | -8.2, p = 0.09 | -2.8, p = 0.07 |

## What it says

- **Not shown over the models.** "Better" needed two of the three models and none opposite. One showed it.
- **TypeScript beat the redesigned language on gpt-oss-20b** by as much as the redesign beat the start. On the other two its lead is not told apart from noise.
- **The primers teach.** Every model scored nothing from a scrambled primer. Over the models that is the one claim that holds: `g1b` against `scrambled` is better.

## Read these numbers with care

- **Why one model and not the others is not known.** gpt-oss-20b was the only one that thinks before it answers. That thinking is what lets a model use the new language is a guess this run cannot test, because the model and the thinking changed together. The test is one model at several reasoning efforts, on tasks that are not these 24.
- **ministral-3-8b is at the floor.** It says nothing for or against the redesign.
- **24 tasks limit the test, not the learners.** More learners would not settle it. More tasks would.
- **Answers without a code fence** are read by one rule, the same for every arm, fixed before the run.
- **The run was amended once.** The first start was throttled by AWS and stopped. The note is in `bedrock.json`.
- These scores are not pooled with [bench/solve](../solve/README.md)'s, whose learners were hosted models.

## Check it

```
node bench/gpu/bedrock.mjs grade full bench/gpu/runs/bedrock-full   # every answer again, no model, 30 to 45 minutes
node --test bench/test/bedrock.test.mjs
```

A second session graded the same commit apart from the first. Every count in the table matched.
