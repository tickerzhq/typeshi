# Both known grammars banned

Six wordless languages have been learned from examples so far. Their inventors used two grammars between them, and people already use both: marks that open and close ([bench/nested](../nested/README.md)), and marks that come first and take a fixed number of parts ([bench/unfenced](../unfenced/README.md)). Here both are banned. Everything else is the same: the same 26 behaviours shown, the same 16 questions, the same hidden lists, the same marks swapped at random.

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
