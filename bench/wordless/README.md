# Programs without words

**Four learners who were told nothing wrote 46 of 48 new programs correctly in a language with no words.** Run on 2026-12-24: two inventors, 16 learners, no API key.

| what the learner saw | programs that work | |
|---|---|---|
| programs in random braille, and what they do (`veiled`) | 46 of 48 | the result |
| the same braille beside the wrong results (`scrambled`) | 0 of 48 | the control |
| the symbols as invented (`seen`) | 48 of 48 | |
| the interpreter too (`source`) | 48 of 48 | the ceiling |

One learner's answer for "keep the positives, square them, add them up": `⡠⠘⠯`. The middle cell, square, it had only ever met inside one other program.

## Read these numbers with care

- **Both misses are one question, and the question was loose.** Behaviour 12 drops the first number, keeps the positives, adds one, squares and sums. Both of the first inventor's learners added one before keeping the positives, which fits all six examples they were given. The score stays as graded.
- **The control learners gave up instead of guessing.** They answered null for everything, so 0 shows the wrong pairs held nothing to learn, not that guesses fail.
- **The programs are small.** Eleven list operations, two to five steps, no conditions, no loops, no names. Both inventors, apart, chose the same design: one symbol per operation, read left to right. That is about the easiest language there is to learn this way.
- **The operations were ours.** The inventor chose the symbols and the grammar, not what there is to talk about.
- **One model family,** as inventor and as learner. Four veiled learners in all.
- **Nothing here is proved in Lean.** Programs are judged by running them.

One mind invents a notation for programs, with no letters or digits in any script. A second mind sees only programs and what they do to lists. No primer, no dictionary, no interpreter. It then has to write programs it has never seen. They are run, and either work or do not.

## Fixed before the first run

- **Shown:** 15 behaviours, each a program and five input and output pairs. Four of the eleven parts (square, reverse, count, drop the first) are never shown alone, so a learner has to take a program apart to find them.
- **Asked:** 12 behaviours that were not shown, two to five steps long, each given only as six input and output pairs.
- **Solved:** the program gives the right output on 27 hidden lists, the empty list included. One try.
- **Gate:** the inventor's own programs must be right on hidden lists for all 15 shown behaviours. A refused invention is kept.
- **Four arms, two fresh learners each:**
  - `veiled`, the one that counts: every glyph is swapped for a random braille cell, so knowing what + or > usually means is no help.
  - `scrambled`, the control: the same, with each program shown beside another program's results. If this scores, the test is broken.
  - `seen`: the glyphs as invented.
  - `source`: the learner also reads the interpreter. This is the ceiling.
- **It worked if,** over both inventors, veiled learners solve at least half and scrambled learners at most one in ten.

The instructions to both minds are in English. What a program means never is.

```
node bench/wordless/run.mjs grade          # grades every saved answer again, no model
node --test bench/test/wordless.test.mjs
```

`runs/` holds every prompt and raw answer. Regrading proves the scores. It cannot prove which model wrote an answer.

## Next

A world where one symbol per operation is not enough: conditions, repetition, a program that takes a program. And the inventor decides what the operations are.

## Safety

The interpreters are code a model wrote. They run in a process with no files, no other processes and no network. That needs a Node whose `--permission` flag also denies the network (Node 26 does), or Linux with `unshare`. Anywhere else the run stops with an error.
