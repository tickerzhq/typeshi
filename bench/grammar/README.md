# A grammar nobody writes in

Can an AI invent a grammar that matches no way people already write, and can another AI learn it from examples alone?

Four inventors were asked for one before ([bench/unknown](../unknown/README.md)). All four came to ways people have written before. This time every known way we listed is named in the prompt and banned, and each language is judged before anybody learns it.

**Not run yet.** The rules below are committed and pushed before the first model call.

## The rules

### Invent

Six inventors, one call each, all asked the same thing. No more are asked, whatever comes back. Each writes programs for 32 behaviours: the 26 of [bench/nested](../nested/README.md) and the six nested ones of [bench/depth](../depth/README.md). It gets the instructions of the last run, with these ways named and banned:

1. brackets: marks that open and close, or a mark that says where a part ends
2. counts: a mark that takes a fixed number of parts, before it, after it or on both sides, or a mark that says how many parts it takes
3. a mark between two parts, with some marks holding tighter than others, as in arithmetic
4. a mark whose size, weight or repetition says how far it reaches, as the dots in Principia Mathematica
5. depth shown by position, by a count beside each step, or by the trail of everything a step is inside, as indented code, an outline or a file path
6. instructions that act on a pile of earlier results, as in Forth
7. a mark that points to another place in the program, by a label, a name, a jump, a distance, or a sign that an owner and its parts share

Four of these are worded a little wider than on the page of the last run, so that a known way in disguise is easier to name.

A language is refused only if one of its 32 programs does the wrong thing on some list. The two checks that looked for brackets and counts have each been wrong once, so here they refuse nothing. They raise a flag, and our own reading has to answer it.

### Judge

Three readings of each language that works, all before any learner is asked:

1. **Ours.** Read by hand from the rules and the interpreter, and pushed before the judge is asked. The question is only this: what tells a reader which parts belong to what? It is asked for the two parts of a choice, the parts of a join, the body of a repeat and the body of a loop. If the parts of even one of them are found in a listed way, the language is that way. Steps that stand side by side do not count.
2. **A fresh judge.** One call. It sees the interpreter, the 32 programs, what each does in words, and the list. It does not see our reading or what the inventor said about it outside the code.
3. **A search** for close relatives in esoteric languages, notations, linguistics and papers, from primary sources. If a source describes a way of writing where the same thing decides what belongs to what, the language is known.

A language **matches none** only if all three say so. Where they disagree, it counts as known. An answer of the judge that cannot be read also counts as known.

The judge is tried first on `given-jun` and `given-lou`, whose ways are known: 5 and 4 in this list. If it misses either one, its word that a language matches none is worth nothing, and no language goes on.

The language must also be able to say the hardest questions. The right answers to 11, 13, 14 and 15 are written by hand, in marks the 32 programs already use, and run before any learner is asked. This also rules out a list of 32 finished programs. A language that cannot say all four does not go to learners.

### Learn

The first two languages that match none, in the order of the inventors' names, go to learners. No more than two. If none matches none, it stops there and that is the result.

| arm | learners in each language | what it sees |
|---|---|---|
| `veiled` | 4 | the 32 programs in random marks, and what they do. The one that counts |
| `jumbled` | 1 | the same marks in each program, in another order |
| `scrambled` | 1 | each program beside another program's results |

The 16 questions and the hidden lists are those of every run since bench/nested. No program shown does what a question does on the hidden lists.

A language is **learned** if

1. veiled learners solve at least 32 of its 64,
2. they solve at least 16 of the 32 that combine forms,
3. the jumbled learner solves less than half the share veiled learners do,
4. the scrambled learner solves at most 1 of 16. If not, nothing is read about that language.

### What each outcome would mean

| what happens | what it suggests |
|---|---|
| no inventor writes a language that works | nothing about new grammars |
| some work and none matches none | asked this plainly, six inventors still did not leave the ways we listed |
| one matches none and is learned | an AI can invent a grammar that matches none of the ways listed, and another can learn it from examples |
| one matches none and is not learned | an AI can invent one, and these 32 examples and this limit were not enough to learn it |

"Matches none" is not "new". Finding no relative does not prove there is none. The nearest one found is named.

In bench/depth, learners with the same 32 behaviours solved 47 of 64 combined questions, in two grammars people have used. That is set beside the result, and no rule depends on it.

### Calls

At most 26 answers: 2 to try the judge, 6 from inventors, 6 from the judge, 12 from learners. Calls that fail without an answer are asked again, and after six failures in all nothing more is asked. So at most 32 calls.

Each is stopped after sixty minutes. It was thirty, and in one language of bench/depth two of the four nested learners ran out of it. A stopped answer, or one past the longest answer allowed, is saved, counts as nothing and is not asked again. Any answer that comes back is kept, whatever it says.

One reply was lost in bench/depth because it came in more than one turn. Now everything a call prints is saved before any of it is read, and a reply in several turns is kept whole, in order.

```
node bench/grammar/run.mjs grade         # reads and grades every saved answer again, no model
node --test bench/test/grammar.test.mjs
```
