# A wordless language with grammar

The rules below were fixed, committed and pushed before the first model call. Results are added after.

[bench/wordless](../wordless/README.md) showed that a model can learn a small language with no words from examples alone. In that language one symbol did one thing and a program was a line of them. Here that is not enough. A program can choose, repeat, join two results, and hold another program inside it.

## The question

Can a mind that sees only marks and what they do to lists learn the grammar, and use it to say something built in a way it was never shown?

## The minds

One mind invents the notation: no letters, digits or spaces in any script. Its interpreter is kept for grading. Every symbol is then swapped for a random braille cell, brackets included. A fresh mind sees 26 programs and what each does to six lists. It writes 16 new programs from what they should do to eight lists. One try. Each is run on 29 hidden lists and is right only if all 29 are.

## Two worlds, two inventors each

- **`given`:** the behaviours are fixed here (`world.mjs`). Eight questions put a new part in a form that was shown. The other eight use forms together in ways no shown program does, most of them one inside another.
- **`free`:** the inventor decides what there is to say, writes the 26 and sets the 16. A question is refused if it does what another program does, uses a symbol the learner never saw, or holds a symbol that does nothing.

An inventor whose notation fails its gate is refused and kept, and another takes its place, at most three more in each world.

## Ten learners for each inventor

| arm | learners | what it sees |
|---|---|---|
| `veiled` | 4 | the programs in random marks, and what they do. The one that counts |
| `jumbled` | 2 | the same marks in each program, in another order. The vocabulary without the grammar |
| `scrambled` | 2 | each program beside another program's results. If this scores, the test is broken |
| `source` | 2 | the notation as invented, and its interpreter. The ceiling |

## It worked if

In the `given` world, over both inventors:

1. veiled learners solve at least half of the 128,
2. they solve at least half of the 64 whose forms are combined in a new way,
3. jumbled learners solve less than half the share veiled learners do,
4. scrambled learners solve at most one in ten.

The `free` world is reported beside it by the same four arms. It is not part of the verdict, because its inventors set their own exam.

## Checked before the first run

- No question has a second answer. All 292,614 programs with one form, alone or beside one plain step, were tried against the eight lists of every question. Each that fits also gives the right result on every hidden list. Programs with more than one form were not tried.
- Straight lines of up to five plain steps can say three of the 16 (questions 3, 4 and 8).
- A notation written by hand passes the gate and scores 16 of 16 through the same path (`bench/test/nested.test.mjs`).

```
node bench/nested/run.mjs grade          # grades every saved answer again, no model
node --test bench/test/nested.test.mjs
```
