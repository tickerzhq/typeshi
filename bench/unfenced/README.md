# No brackets

Every language in [bench/nested](../nested/README.md) marks a part by opening and closing it, as most programming languages do. A learner that has read a great deal of code may already expect that. Here an inventor may not do it. Everything else is the same: the same 26 behaviours shown, the same 16 questions, the same hidden lists, the same marks swapped at random.

## The question

Can a mind invent grammar that does not open and close, and can another learn it from marks and results alone?

## The rule

The inventor gets the first inventors' instructions word for word, with one more: no brackets in any disguise, no mark that has to be matched by a later one, no mark that says where a part ends, no mark that fences a part on both sides.

`fences` in `run.mjs` checks it. It refuses a notation where one mark is matched, one for one and in order, by an earlier or a later mark out of some set, in every program. It refuses a mark that always comes in twos. It reads the 26 programs shown and the inventor's own 16. A mark counts where three programs or more use it. It finds the brackets in all four earlier languages, from the shown programs alone, and lets through two bracket-free languages written by hand (`bench/test/unfenced.test.mjs`).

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

These rules were committed and pushed before the first model call.

```
node bench/unfenced/run.mjs grade        # grades every saved answer again, no model
node --test bench/test/unfenced.test.mjs
```
