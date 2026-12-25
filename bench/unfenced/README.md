# No brackets

Every language in [bench/nested](../nested/README.md) marks a part by opening and closing it, as most programming languages do. A learner that has read a great deal of code may already expect that. Here an inventor may not do it. Everything else is the same: the same 26 behaviours shown, the same 16 questions, the same hidden lists, the same marks swapped at random.

**It worked.** Run on 2026-12-25. Two inventors each wrote a language with no brackets, and fresh learners solved 126 of 128 questions from marks and results alone.

| arm | right | questions that combine forms in a new way |
|---|---|---|
| `veiled` | 126 of 128 | 64 of 64 |
| `jumbled` | 0 of 32 | 0 of 16 |
| `scrambled` | 0 of 32 | 0 of 16 |
| `source` | 32 of 32 | 16 of 16 |

- **Both inventors had the same idea.** The mark comes first, and each kind of mark takes a fixed number of parts after it. `?=*-` is "if it is even, double it, or else flip its sign". Nothing has to close, because the count says where a part ends. Both passed the check the first time, and reading both by hand found no hidden bracket.
- **The idea is not new.** Logicians have written this way since the 1920s, and it is called Polish notation. The inventors left the common habit for a less common one. They did not find a grammar nobody has seen.
- **The two misses are one question.** `given-hal` has no loop. "Add one until it is above zero" has to be said another way there, and two of its four learners found one: they built the number 1 out of the only fixed number the language has, a 6. The other two got it wrong.
- **It is level with brackets, not better.** The same questions with brackets scored 128 of 128.

## What this does not show

- **The controls mostly ran out of time.** Both jumbled learners and one of the two scrambled ones were stopped at fifteen minutes with no answer. They score nothing under the rules below, but a stopped learner is weaker evidence than a wrong one. Every veiled learner finished within two minutes. The one scrambled learner that did answer got 0 of 16.
- **One model family,** as inventor and as learner. Two inventors and eight veiled learners.
- **The learner may know this grammar too.** Polish notation is in books and in code. The marks were hidden, the habit was not. With both known grammars banned, learners did much worse on questions that combine forms, in [bench/unknown](../unknown/README.md).
- **Two extra inventor calls were started by a test of the script and stopped within a minute.** Nothing they wrote was saved or read.

The rules below were fixed, committed and pushed before the first model call. They are unchanged.

## The question

Can a mind invent grammar that does not open and close, and can another learn it from marks and results alone?

## The rule

The inventor gets the first inventors' instructions word for word, with one more: no brackets in any disguise, no mark that has to be matched by a later one, no mark that says where a part ends, no mark that fences a part on both sides.

`fences` in `run.mjs` checks it. It refuses a notation where one mark is matched, one for one and in order, by an earlier or a later mark out of some set, in every program. It refuses a mark that always comes in twos. It reads the 26 programs shown. A mark counts where three programs or more use it. It finds the brackets in all four earlier languages, from the shown programs alone, and lets through two bracket-free languages written by hand (`bench/test/unfenced.test.mjs`).

It has a limit. A bracket that also does a second job somewhere else would slip past it. So each language that passes is also read by hand, and what is found is written here.

## The minds

Two inventors, on the `given` behaviours. A refused one is kept and another takes its place, at most three more. Seven learners for each. An inventor is stopped after thirty minutes and a learner after fifteen. A stopped one is saved, counts as nothing solved, and is not asked again.

| arm | learners | what it sees |
|---|---|---|
| `veiled` | 4 | the programs in random marks, and what they do. The one that counts |
| `jumbled` | 1 | the same marks in each program, in another order |
| `scrambled` | 1 | each program beside another program's results |
| `source` | 1 | the notation as invented, and its interpreter. The ceiling |

## It worked if

Over both inventors:

1. veiled learners solve at least half of the 128,
2. they solve at least half of the 64 whose forms are combined in a new way,
3. jumbled learners solve less than half the share veiled learners do,
4. scrambled learners solve at most one in ten.

If no two inventors pass the gate, that is the result.

```
node bench/unfenced/run.mjs grade        # grades every saved answer again, no model
node --test bench/test/unfenced.test.mjs
```
