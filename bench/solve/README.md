# Does a redesigned language make a model better?

[The teaching loop](../teach/README.md) made programs shorter, but every version solved every task, so nothing could show a gain in correctness. This run uses tasks the learners often fail. Run on 2026-12-24: 28 model calls, no API key, no money spent.

**The answer: not shown.** Learners of the redesigned language solved 32 of 72 programs, against 22 of 72 in the starting language. That is 10 more, 14 points, with p = 0.051. The rule fixed beforehand asked for p below 0.05, so this counts as not told apart from noise. With a sample this small, a real gain of this size is missed more often than it is found. It also did not beat plain TypeScript, which solved 28 of 72 (p = 0.63).

| what the learner was taught | solved | each learner, of 24 | tokens a program | tokens per solved program |
|---|---|---|---|---|
| TypeScript, which it already knows | 28 of 72 | 8, 11, 9 | 357 | 918 |
| the starting core | 22 of 72 | 8, 6, 8 | 493 | 1,613 |
| the starting core, writing notes before the code | 20 of 72 | 9, 4, 7 | 599 | 2,158 |
| **generation 1, redesigned by a model** | **32 of 72** | 11, 11, 10 | 573 | 1,288 |
| the control: generation 1's lessons with the code scrambled | 0 of 72 | 0, 0, 0 | 326 | |

| comparison | difference | p | |
|---|---|---|---|
| **generation 1 against the starting core** | **+10** | **0.051** | the one that decides |
| generation 1 against TypeScript | +4 | 0.63 | secondary |
| the starting core against TypeScript | -6 | 0.39 | secondary |
| notes against the starting core | -2 | 0.82 | secondary |
| generation 1 against notes | +12 | 0.010 | secondary, one of five, not corrected for that |
| generation 1 against the control | +32 | below 0.0001 | secondary |

p is an exact two-sided sign-flip test, paired by task.

## Two things that sit on the line

- **The first grading said 27, not 32** (+5, p = 0.47). Its parser took a `#` note at the end of a program for a heading, lost its place, and 12 rightly formatted programs of one learner were never run. The fix changes no other program in any arm. It was made after the scores were seen, and it helps the redesigned language, so both scores are in `results.json`.
- **One more program would have crossed the line.** The same learner left out the heading of its first program. The format rule counts that as no answer. The program itself is right, and with it p would be 0.042. A result that turns on one heading is not a result.

No learners were added after this was seen, though four calls were left. Running until p falls below 0.05 would make the number mean nothing.

## What the redesign was

The proposer called it Second Try. A program can hold several whole attempts and the task's own examples, and the interpreter runs the attempt that gets the most examples right. Notes come before code. Reading something that is not there gives null instead of stopping. Sorting by keys, splitting, dates and grouping are built in.

- **Nobody used the main idea.** None of the 71 programs its learners wrote holds a second attempt. Taking the examples out changes no score. So any gain has to come from the rest, mostly the forgiving rules and the built-ins, which are close to what Python and TypeScript already have.
- **Notes alone did not help.** The learners cannot think before they write, so notes could have been the whole effect. The notes arm was added before the held-out run to test that. It scored about the same as the core without them.
- **The learners did learn from the lessons.** With the same words in scrambled order they solved nothing.
- **What is proved.** [`Choice.lean`](Choice.lean) models the choice: no attempt gets more examples right than the chosen one, and a second attempt can still lose an answer the first had right. It is a model of the rule. That the JavaScript does the same is tested, not proved. The proposer gave no proof of its own.

## A limit of typeshi today

**typeshi cannot express these programs.** Its counting rules only count and sum rows. Its on-chain functions carry Rust inside an Anchor program, with no way to run one on an input and read the answer. So the starting language here is not typeshi. It is [`core.js`](core.js), the smallest executable core we could define: whole numbers, text, lists, maps, conditions, loops, functions and six built-ins. The Rust compiler does not read it, or generation 1.

The core turned out one part too small. It has no way to ask whether a value is a number or a list, so one practice task could not be written in it. The held-out tasks do not need that.

## How it was run

1. **Difficulty was set on a pilot.** A small model that thinks solved 12 of 12 hard tasks, twice. One that cannot think solved 1 of 12, then 8 of 16 easier ones. The 24 held-out tasks were written at that level. No learner had seen one.
2. **Everything was fixed first.** Commit `0cf1ecf` holds the tasks, metric, rule, sample size and the hash of every file, pushed before the first proposal. The held-out run began after commit `9e74b63`.
3. **A model proposed** a whole new interpreter. It saw the old one, its primer and the pilot results, never a held-out task. To pass the gate its own three lessons had to be right on every hidden input.
4. **Another model wrote the primer,** from the same prompt for both languages.
5. **Three cold learners per arm** each wrote all 24 programs in one reply. No tools, no thinking, an empty directory.
6. **Programs were graded by running them** on about 65 hidden inputs each. One wrong answer fails the program.

## Read these numbers with care

- **The sample is small.** With 24 tasks and 3 learners, a true gain of 20 points is found about 68% of the time, 15 points about 41%, 10 points about 18%. This was worked out beforehand (`node bench/solve/stats.mjs`).
- **One evolved generation, not two.** The plan said two. The first version of generation 1 was thrown out because its primer came to 2,525 tokens, over the cap of 2,500. A second generation would then have passed the limit on calls. This was decided before the held-out run.
- **Three calls were wasted:** two pilot calls stopped by a time limit on the command, and one short test that thinking could be switched off. A fourth was refused because the learner thought when it should not have.
- **The learners are handicapped on purpose.** A small model without thinking is not how anyone writes code. The small model that thinks had no trouble with the core at all.
- **One model family.** Proposer and teacher are model A, the scored learners model B. Models B and C are smaller.
- **Many failures are misreadings, not slips of language.** The same mistake turns up in every arm, such as keeping half of a failed install. No language here prevented those.

## What to try next

Of the failed programs, most were already wrong on the two examples printed in the task: 27 of 44 in TypeScript, 37 of 50 in the core. The learner never finds out. A language that runs the examples and hands the failure back for one more try aims at that directly, and TypeScript should get the same second try. It needs about 60 tasks to find a gain of 15 points.

## Check it yourself

```
npm ci --prefix site
node bench/solve/run.mjs regrade         # grades every raw answer again, no model, about a minute
node bench/solve/ablate.mjs              # what the parts of generation 1 did
node --test bench/test/solve.test.mjs
```

It needs a Node that can deny a program the network (26 does), or Linux with `unshare`, because it runs code a model wrote. `runs/` holds every prompt, raw answer and refusal. `amendments.json` lists every change to a frozen file, with the reason. Regrading proves the scores. It cannot prove which model wrote an answer.
