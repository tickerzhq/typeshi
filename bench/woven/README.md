# Can a woven grammar be learned?

In [bench/grammar](../grammar/README.md) six inventors had every listed way of writing banned, and all six wove the parts of a program through each other. A search found that rule already described, so no learner was asked. This asks. Can a fresh AI learn a woven grammar from 32 programs and what they do, with no word of explanation?

**Not run yet.** These rules, the bar and the meaning of each outcome were committed and pushed before the first model call.

## The rules

### The two languages

`given-mae` and `given-rue`, with their saved interpreters and their saved 32 programs. Nothing is invented and nothing in them is changed.

- **Why `given-mae`.** It is the plainest: one owner, one beat, and a part is every mark at the same place in bar after bar.
- **Why `given-rue`.** Neither our reading nor the judge found a listed way in it, and it differs most from `given-mae` among the three languages of which that is true. Its weave ends when the mark misses a beat, so steps can follow it. In `given-mae` a weave runs to the end. Its choices and loops have marks of their own, and each part says for itself which numbers it takes. In `given-mae` the test is the owner, and the number of parts says whether it keeps, loops or chooses.
- **Why not `given-sol`.** It is nearly the same rule as `given-mae`.
- **Why not `given-nel` or `given-pip`.** By our reading they count parts with marks, so they are weaker examples of weaving.

Both keep time with the owner's mark. So this is one kind of weaving in two forms, not two kinds.

### The learners

| arm | learners in each language | what it sees |
|---|---|---|
| `veiled` | 4 | the 32 programs in random marks, and what they do. The one that counts |
| `jumbled` | 2 | the same marks in each program, in another order |
| `scrambled` | 1 | each program beside another program's results |

Fourteen calls. The prompts are the ones `prompts` in bench/grammar writes, with the same 16 questions, the same hidden lists and the same random marks. Each is stopped after sixty minutes.

- **Why two jumbled learners and not one.** The order of the marks is the grammar here, so this control matters most. In three earlier runs, three of the six jumbled learners in the `given` languages ran out of time, and each counted as nothing solved. That passes the control without testing it. So here a jumbled learner counts only if it answers, and at least two of the four must.
- **Why four veiled learners.** The bar is half, and earlier languages were mostly far above it or clearly below it. If this lands close to the bar, eight learners will not settle it, and the page will say so. No more are asked.

### Which questions need weaving at depth

Half the questions that combine forms can be answered without a weave inside a weave. Doing "if even add one, if not double" twice is also one flat choice with two steps on each side. So a learner could reach 32 of 64 and never weave at depth. `flat.mjs` looks for such answers, and found none for these:

| language | questions with no flat answer found |
|---|---|
| `given-mae` | 11, 13, 14, 15, 16 |
| `given-rue` | 11, 13, 14 |

That is 32 answers over four learners in each language, and they have a bar of their own. The search covers parts of up to three to five steps, up to four joined parts, and in `given-rue` some pairs of weaves in a row. None found does not prove that none exists. So the shape of every right answer is also read afterwards: does it hold a weave inside a weave or not?

### If a learner fails, it is not the language

`bench/test/woven.test.mjs` holds a right answer to all 16 questions in both languages, written by hand before any learner. They use only marks the 32 programs use, and run right on every hidden list. In both languages, no answer to a question in the table above has its owners and rests in the same places as any example. So those cannot be had by copying the shape of an example and changing its steps.

Two things may still be hard, and are written down now:

- In `given-mae` a test keeps numbers only when it is the last mark of its part. A rest behind it turns it into a loop that never ends.
- In `given-rue` only three of the 32 examples have a weave inside a weave, against seven in `given-mae`. Its inventor could say the other four behaviours flat.

### The bar

Over both languages, a woven grammar is **learned** if

1. veiled learners solve at least 64 of 128,
2. at least 32 of the 64 that combine forms,
3. at least 16 of the 32 with no flat answer found,
4. jumbled learners who answer solve less than half the share veiled learners do,
5. scrambled learners who answer solve at most one in ten. If not, or if none answers, nothing is read.

### What each outcome would mean

| what happens | what it suggests |
|---|---|
| all five hold | a fresh AI can learn a woven grammar from examples, and from the order of the marks |
| 1, 2, 3 and 5 hold, 4 does not | the questions can be solved, but not clearly because of the order |
| 1, 2, 3 and 5 hold, fewer than two jumbled learners answer | it can be learned, and nothing is said about the order |
| 1 holds, 2 or 3 does not | the flat part of the grammar was learned, and weaving at depth was not |
| 1 does not hold | not learned from these 32 examples in this time. The language can say every answer, so that is not the reason |
| 1, 2 or 3 fails, but would hold if every stopped learner had solved everything | not shown, and running out of time could be why |

Each language is also read alone, against half of its own questions. If only one passes, the page says so beside the result.

In [bench/depth](../depth/README.md), learners with the same 32 behaviours solved 47 of 64 combined questions, in two grammars people have used. That is set beside the result. It is not an arm, and no rule depends on it.

### Beat or shape

After grading, every answer is read. Two counts are fixed now, both over right answers of veiled learners:

- **nested**: the program holds a weave inside a weave, read by the language's own rule.
- **fresh shape**: a mark in it comes back on a beat, and its owners and rests stand where no example has them.

A learner who only copies shapes gets few of either. Anything said about how a learner thought is quoted from its saved reply.

### Calls

A stopped answer, or one past the longest answer allowed, is saved, counts as nothing solved and is not asked again. Any answer that comes back is kept, whatever it says. Everything a call prints is saved before it is read.

A call that fails without an answer is kept with its error and asked again. After six such failures nothing more is asked. A call refused because a plan or service limit was reached is not one of the six. It is asked again when it can run. Nothing is read until all fourteen are back.

```
node bench/woven/run.mjs grade         # grades every saved answer again, no model
node bench/woven/flat.mjs              # the search for flat answers
node --test bench/test/woven.test.mjs
```
