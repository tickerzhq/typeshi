# Both known grammars banned

Six wordless languages have been learned from examples so far. Their inventors used two grammars between them, and people already use both: marks that open and close ([bench/nested](../nested/README.md)), and marks that come first and take a fixed number of parts ([bench/unfenced](../unfenced/README.md)). Here both are banned. Everything else is the same: the same 26 behaviours shown, the same 16 questions, the same hidden lists, the same marks swapped at random.

**It did not work.** Run on 2026-12-25. Learners solved 80 of 128, but only 23 of the 64 questions that combine forms in a new way. The bar was 32. Neither grammar was new.

| arm | right | questions that combine forms in a new way |
|---|---|---|
| `veiled` | 80 of 128 | 23 of 64 |
| `jumbled` | 1 of 32 | 0 of 16 |
| `scrambled` | 0 of 32 | 0 of 16 |

The other three rules were met. With the same questions, brackets scored 64 of 64 on the combined ones, and so did fixed counts.

## What the minds invented

| run | how parts are put together | what happened | known way |
|---|---|---|---|
| `given-ivo` | a mark is sounded again before each of its parts, and louder marks reach further | refused | 2 |
| `given-jun` | every step wears a run of `.` and `:`. A longer run belongs to the step before it, and a change of run starts another part | passed, 43 of 64 | 3 |
| `given-kit` | every step carries the whole trail of conditions it sits inside | refused, wrongly | 3 |
| `given-lou` | dots after a mark are its weight, and a mark owns the lighter marks after it | passed, 37 of 64 | 2 |

- **None is new.** Told to look for a way nobody writes in, all four came to one of the five ways listed below. No search for closer relatives was made.
- **One refusal was a mistake of the check.** `counted` says `●` takes two parts in `given-kit`. Its own interpreter also runs `●` with one part and with three. The eight programs the check reads happen to fit fixed counts. The rules were set, so the refusal stands and nobody learned that language.
- **The other refusal was fair.** `given-ivo` kept every second number where it should have kept the even ones. It was also flagged as brackets, which was too strict: the mark that comes twice there begins each part and closes nothing.

## Where the learners stopped

- **They learned the parts and not the depth.** Four questions put a choice, or a loop with a test, inside another form and cannot be got round by writing a step out twice: 11, 13, 14 and 15. Nobody solved any of them, 0 of 32. Most answers put the inner form at the same depth as the outer one. One learner wrote that it could not work out how the notation marks nesting.
- **It is not the languages' fault.** Both can say every question that most learners missed. The right programs, written by hand, are run in `bench/test/unknown.test.mjs`.
- **The examples hardly show depth.** One program of 26 in `given-jun` goes two deep. In `given-lou` no mark has more than two dots, and as we wrote them all four of those questions need three or more. The earlier languages had no nested examples either, and their learners went deeper without being shown.
- **So part of the earlier scores may be recognition.** A learner that knows brackets knows they nest. These grammars are less familiar, and there the step to a new depth was not taken. This run cannot tell an unfamiliar grammar from one that needs more examples. Showing a few nested programs would.

**Answered on 2026-12-26.** The same two languages with six nested programs more: 47 of the 64 combined questions, against 25 with six flat ones. It suggests that depth was shown too little ([bench/depth](../depth/README.md)). That run also corrects this page: question 15 can be got round, by negating first and then making two flat choices. Nobody here did.

## What else this does not show

- One model family, two inventors, eight veiled learners.
- One of the four control learners was stopped at thirty minutes with no answer. The other three answered.
- No learner was given the interpreter this time.

The rules below were fixed, committed and pushed before the first model call. They are unchanged.

## The question

With both habits gone, what does a mind invent, has anybody written that way before, and can another mind learn it from marks and results alone?

## The rule

The inventor gets the instructions of `bench/unfenced` word for word, with two lines more: no mark may take a fixed number of parts, and people already write in those ways, so look for one nobody writes in yet.

- `counted` in `run.mjs` refuses a notation where every mark can be given one count of parts that explains all eight shown programs that are a single choice or a single join, read from the front or from the back. It finds the counts in both languages of `bench/unfenced` and in one written by hand to be read from the back. It does not take brackets for counts.
- `fences` refuses brackets, as before, with one change. A mark standing twice between three parts comes in twos and fences nothing, so it is refused only if it begins or ends some program. A language written by hand showed this before any model call.
- Both read only the 26 programs shown, and both can be got round. So each language that passes is read by hand as well.

## Is it new?

A language that passes is not called new for that. It is first compared, by hand, with ways people already write:

1. a mark between two parts, with some marks holding tighter than others, as in arithmetic
2. a mark whose size or repetition says how far it reaches, as the dots in Principia Mathematica
3. depth shown by position or by a count beside each step, as indented code or an outline
4. instructions that act on a pile of earlier results, as in Forth
5. a mark that points to another place in the program, as a label, a jump or a name

If it is one of these, that is said. If it is none, what is said is that it matched none of these five and neither banned one. That is not proof that nobody has written that way.

## The minds

Two inventors that pass, on the `given` behaviours. A refused one is kept and another takes its place, at most three more. Six learners for each. An inventor or a learner is stopped after thirty minutes, twice what learners had before, because three of the last four controls ran out of time. A stopped one is saved, counts as nothing solved, and is not asked again. So is one that writes past the longest answer allowed.

| arm | learners | what it sees |
|---|---|---|
| `veiled` | 4 | the programs in random marks, and what they do. The one that counts |
| `jumbled` | 1 | the same marks in each program, in another order |
| `scrambled` | 1 | each program beside another program's results |

## It worked if

Over both inventors:

1. veiled learners solve at least half of the 128,
2. they solve at least half of the 64 whose forms are combined in a new way,
3. jumbled learners solve less than half the share veiled learners do,
4. scrambled learners solve at most one in ten.

If two inventors do not pass the gate, that is the result. Whether a grammar is new is reported beside this and is not part of it.

```
node bench/unknown/run.mjs grade         # grades every saved answer again, no model
node --test bench/test/unknown.test.mjs
```
