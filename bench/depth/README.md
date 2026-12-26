# Was depth shown too little?

In [bench/unknown](../unknown/README.md) learners got 80 of 128 with both known grammars banned, but only 23 of the 64 questions that combine forms. The bar was 32. The 26 programs they saw hardly show one form inside another. So that run could not tell an unfamiliar grammar from one that was shown too little. This run is meant to tell them apart.

**It suggests that depth was shown too little.** Run on 2026-12-26. Learners shown six nested programs solved 47 of the 64 questions that combine forms. Learners shown the same six inner forms by themselves solved 25. The bar was 32, and dealing the two names again at random gives a gap that large 2.6% of the time.

| arm | right | questions that combine forms | questions 11, 13, 14 and 15 |
|---|---|---|---|
| `nested` | 95 of 128 | 47 of 64 | 23 of 32 |
| `flat` | 84 of 128 | 25 of 64 | 1 of 32 |
| `scrambled` | 0 of 32 | 0 of 16 | 0 of 8 |
| the first learners, an earlier run | 80 of 128 | 23 of 64 | 0 of 32 |

So the grammar was probably not the limit. Six more programs without depth moved almost nothing. Six with it did.

## What the two languages say

| language | `nested`, forms combined | `flat`, forms combined |
|---|---|---|
| `given-jun` | 32 of 32 | 12 of 32 |
| `given-lou` | 15 of 32 | 13 of 32 |

- **In `given-jun` it is plain.** All four nested learners solved all 16 questions. That includes 13 and 14, whose answers have a shape no example had.
- **In `given-lou` two of the four nested learners ran out of time.** They count as nothing solved. The two that answered got 15 and 16 of 16. So by count this language alone shows almost no gain, and nobody knows what the other two would have written.
- **No flat learner ran out of time.** So reading depth in `given-lou` may take longer than thirty minutes allows. That is a guess from two learners.
- **One flat learner solved question 15 without any depth.** It negated the list first and then put two flat choices one after the other. The page of the earlier run said that question could not be got round, and that was wrong.
- **No other flat learner solved any of those four questions**, in either language. Most wrote the inner form at the same depth as the outer one, as the first learners did.

## What went wrong

- **One call was asked twice.** `flat-2` in `given-lou` answered after 26 minutes, but in more than one turn, and the script takes only one. It threw the reply away before anyone saw it. What it recorded is in `flat-2.failed-1.txt`. The rules say a failed call is asked again, and it was. The second answer solved 3 of its 8 combined questions.
- **It could have mattered.** With 6 or more there, the gap would no longer have been clear by the rule below, and the reading would have been "over the bar, but not clearly because of depth". All eight flat learners solved 3 or 4.
- The rules said that any answer that comes back is kept. This one was not, and the script should have saved it.

## What this does not show

- One model family, two languages, eight learners in each arm, one control in each language.
- Neither grammar is new. Both are ways people have written before ([bench/unknown](../unknown/README.md)). Whether a grammar nobody has used can be learned is still open.
- Six programs were enough here. Nobody tried two, or twelve.
- Brackets and fixed counts were learned with no nested example. These two were not. So knowing a grammar already may still save examples.

The rules below were fixed, committed and pushed before the first model call. They are unchanged.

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
