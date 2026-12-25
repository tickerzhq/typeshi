# A wordless language with grammar

**Eight learners who were told nothing solved 128 of 128 questions in languages with choices, loops and programs inside programs. Eight more solved 127 of 128 in languages whose inventors also decided what there is to say.** Run on 2026-12-25.

| what the learner saw | `given` world | `free` world |
|---|---|---|
| random marks, and what they do (`veiled`) | 128 of 128 | 127 of 128 |
| the same marks in another order (`jumbled`) | 2 of 32 | not run |
| each program beside the wrong results (`scrambled`) | 0 of 64 | not run |
| the notation and its interpreter (`source`) | 63 of 64 | 64 of 64 |

Half the `given` questions combine forms in a way no shown program does. Veiled learners solved all 64 of those. One learner of a `free` language wrote its grammar down before answering, from the marks alone: which pair of marks chooses, which repeats, and that the repeat count is read from the list (`runs/free-fay/veiled-4.raw.md`).

## Read these numbers with care

- **Two of the four jumbled learners gave no answer that counts.** Each wrote past 200,000 tokens on marks with no order to find, and the run ended without one clean answer. They were not tried again. The 2 of 32 is over the two that finished, so the third test below rests on two learners.
- **The `free` world has no controls.** They were planned and stopped, because a learner given broken marks costs many times what a real one does. Its row was never part of the verdict.
- **The grammars are familiar.** All four inventors chose marks that open and close around a part, as most programming languages do. A learner that has read a great deal of code may already expect that. The marks were hidden, the habit was not. Languages with no brackets came after, in [bench/unfenced](../unfenced/README.md).
- **Repeating twice or three times was not a loop.** Both `given` inventors wrote the part out again instead. Their real loop is "do this until that is true", which three questions need or can use. The `free` languages count their repeats from the list itself.
- **One model family,** as inventor and as learner. Sixteen veiled learners in all. Three small models from other companies came after, [below](#other-companies-models).
- **Nothing here is proved in Lean.** Programs are judged by running them.

The rules below were fixed, committed and pushed before the first model call. They are unchanged.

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

## Other companies' models

**Mostly they could not.** One of the three can use the languages at all, and it picked up a little of them from the marks. Run on 2026-12-25 on Amazon Bedrock: 960 questions, 7.17 USD.

| questions solved | gpt-oss-20b (OpenAI) | qwen3-coder-30b (Alibaba) | ministral-3-8b (Mistral) |
|---|---|---|---|
| random marks, and what they do (`veiled`) | 15 of 192 | 0 of 64 | 1 of 64 |
| the same marks in another order (`jumbled`) | 0 of 64 | 0 of 64 | 0 of 64 |
| each program beside the wrong results (`scrambled`) | 0 of 64 | 0 of 64 | 0 of 64 |
| the notation and its interpreter (`source`) | 55 of 128 | 0 of 64 | 0 of 64 |
| by the rules below | learns some of the grammar | too weak to tell | too weak to tell |

How to read it:

- **The label is kinder than the evidence.** 8 of gpt-oss-20b's 15 answers are to questions that a line of plain steps can say, so they show the marks were learned and not the grammar. The other 7 choose, join, or do something to each number, and one puts a choice inside a choice. Over the questions that need such forms it solved 7 of 174 against 0 of 58, p = 0.03. That is above the 0.01 set beforehand. This cut was made after the run.
- **14 of the 15 are in the `given` languages.** In the two whose inventors chose what to say, it solved 1 of 96.
- **Much of the gap may be room.** 202 of its 448 answers ran out at 64,000 tokens, 105 of them from the random marks. With more room it might solve more. That was not tried.
- **Family and size cannot be told apart here.** These models are far smaller than the family that invented the languages and learned them without a miss. A large model from another company is the test that would separate the two, and it has not been run.

### The rules

These were fixed, committed and pushed before the run they are for. Two trials came first and are in `families.json`. None of their answers count.

Three models that anyone can download, from OpenAI, Alibaba and Mistral, see the four languages above exactly as the first learners did. They are far smaller than the family that invented the languages, so each question is its own prompt. The marks, the examples, the questions and the hidden lists are the same.

- **Too weak to tell:** a model that solves less than a quarter of the questions with the interpreter in front of it. Its other scores say nothing about the languages.
- **Learns the grammar:** it solves more from the random marks than from the same marks in another order, and more than from examples with the wrong results, each at p < 0.01, and at least half the share it solves with the interpreter.
- **Learns some of the grammar:** the same, but less than half that share.
- **Not shown:** anything else.

The test flips the gap between two arms at random, question by question, over the 64 questions of the four languages. An answer that runs out of room is wrong, in every arm.

```
node bench/nested/families.mjs grade
node --test bench/test/families.test.mjs
```

## Next

- A large model from another company as the learner. The small ones above leave family and size mixed.
- A language that is not brackets: an inventor told that nothing may open and close.
- Then the question this is for: can a language like this let a mind solve something it could not solve before?
