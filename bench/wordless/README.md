# Programs without words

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
