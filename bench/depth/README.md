# Was depth shown too little?

In [bench/unknown](../unknown/README.md) learners got 80 of 128 with both known grammars banned, but only 23 of the 64 questions that combine forms. The bar was 32. The 26 programs they saw hardly show one form inside another. So that run could not tell an unfamiliar grammar from one that was shown too little. This run is meant to tell them apart.

Not run yet. The rules below are fixed, committed and pushed before the first model call.

## What changes

Nothing is invented. The two languages that passed, `given-jun` and `given-lou`, are used again with their saved interpreters, the same 26 programs, the same 16 questions, the same hidden lists and the same random marks. A learner sees the first learners' prompt word for word, with six programs more after the 26.

| arm | learners in each language | what the six more programs are |
|---|---|---|
| `nested` | 4 | one form inside another |
| `flat` | 4 | the inner forms of those same six, each by itself |
| `scrambled` | 1 | the nested ones, with all 32 programs beside another program's results |

`flat` is there so that a gain cannot be put down to seeing more programs, or to seeing those inner forms. The two arms share both. Only the depth differs.

The score of the first learners, 23 of 64, is set beside the arms. It comes from an earlier run, so it is not an arm and no rule depends on it.

## The six programs

Written by hand from each inventor's own rules, and run on the inventor's interpreter in `bench/test/depth.test.mjs`.

| nested | flat |
|---|---|
| if positive: doubled joined to squared. If not: add one | doubled joined to squared |
| if over five: negate. If not: plus one joined to doubled | plus one joined to doubled |
| add one, then reversed joined to without its first. That joined to sorted | reversed joined to without its first |
| reversed, joined to: double, then sorted joined to the positive ones | sorted joined to the positive ones |
| until over five: double if positive, add one if not | double if positive, add one if not |
| until even: add one if positive, negate if not | add one if positive, negate if not |

**How close they come to the questions.** The same test checks all of this.

- None does what a question does on the hidden lists. None holds a piece of a question that the 26 did not already hold.
- The nested ones pair forms in three ways: a join in a choice, a join in a join, a choice in a loop. The questions use eight other pairs, and none of these three. So no learner is shown a pairing it is asked for.
- The shape of a program can still be the shape of an answer. In `given-jun`, our hand-written answers to 11 and 15 have the marks of depth in the same places as a nested example, with other marks between them. In `given-lou` that is so for 13. It is not so for 14 in either, for 13 in `given-jun`, or for 11 and 15 in `given-lou`. Those are the harder test, so the four questions are also reported one by one.
- In `given-lou` no example has more than three dots on a mark. Our answer to 15 needs four.

## The rules

Eighteen calls, each stopped after thirty minutes. A stopped answer, or one past the longest answer allowed, is saved, counts as nothing solved and is not asked again. A call that fails without an answer is not an answer: what went wrong is kept beside the runs, and it is asked again. Any answer that comes back is kept, whatever it says.

Over both languages, on the 64 questions that combine forms:

- **The bar** is 32 of 64, as before.
- **Clearly more** means at least 8 more of 64 than the other arm, which is one question a learner, and a gap that chance rarely gives: deal the names `nested` and `flat` again among the eight learners of each language, in every possible way, and at most 5% of the deals give a gap as large.
- **The control** must solve at most 3 of its 32. If not, nothing is read.

| `nested` | `flat` | what it would mean |
|---|---|---|
| at the bar | clearly less | depth was shown too little |
| at the bar | also at the bar, not clearly less | it was the number of examples |
| at the bar | under the bar, not clearly less | over the bar, but not clearly because of depth |
| under the bar | clearly less | examples of depth help, and six are not enough |
| under the bar | under the bar, not clearly less | the unfamiliar grammar is the likelier limit |
| under the bar | at the bar | nothing here explains it |

`reading` in `run.mjs` is this table as code. Each outcome only suggests what it says. It is one model family, two languages and eight learners in each arm. Six programs are few, so the fifth row would not prove that more could not help.

```
node bench/depth/run.mjs grade         # grades every saved answer again, no model
node --test bench/test/depth.test.mjs
```
