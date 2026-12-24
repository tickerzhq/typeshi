# A count that carries its own proof

`typeshi prove` turns one day of a counting rule into a small Linux program and a theorem about it. Lean's kernel checks the theorem. This page says what the theorem covers and what you still have to trust. It is a research demo and no Tickerz number depends on it.

```sh
sh lean/proven/build.sh      # once: fetches the model, builds the compiler and its proof
cargo run -- prove site/fixtures/lean/perm.shi site/fixtures/lean/perm.csv --day 2026-12-07
```

`--at-least 20` asks whether the count reaches 20, which is how a yes or no question about a day settles. To check the recorded counts without typeshi, run `sh lean/proven/check.sh`.

## What is proven

For each program, the theorem reads:

```lean
theorem program_answers (input : List Byte) (small : input.length < 2 ^ 61) :
    AnswersWhenRun program input s!"{rule.answer input}\n"
```

`program` is every byte of the executable. `AnswersWhenRun` is about every fair run of it, started as Linux starts a program with that input on its standard input. The kernel may hand over the bytes at any pace, and any read may fail with any error.

- If no read fails, the program reads all of the input, writes exactly that text, does nothing else and exits with zero.
- If a read fails, it writes nothing and exits with one. Half a file never becomes a count.

The theorem rests on Lean's three usual axioms and on nothing added.

It comes from one theorem for every rule, `rule_correct` in `lean/proven/Proven/RuleCorrect.lean`. A certificate adds only one fact: that the compiler, run by Lean's kernel, gives these bytes for this rule.

The rules covered count the rows of a CSV file where tests hold. A test is that a cell begins with some text, or that it is a plain decimal number of at least some value. Tests join with `and` and `or`. A rule may refuse a file with too many rows. `typeshi prove` reaches the part that `.shi` files can say today: the rows of a day. The rest is in the sentences of `lean/proven`.

## What you still trust

- **The rows.** The theorem says the count follows from the file. It says nothing about whether the file is true or complete.
- **The meaning.** `Rule.answer` in `lean/proven/Proven/Rule.lean`, about 130 lines, is what Lean takes a rule to mean. Read it.
- **Writing the answer.** The theorem assumes that each write to standard output takes its byte, and that nobody stops the program with a signal. If a write fails, the program's code exits with one, but the theorem does not cover that.
- **From typeshi to Lean.** Plain Rust in `src/prove.rs` turns the rule into a sentence, and `Main.lean` reads the sentence. Neither is proved. `lean/proven/differential.py` writes its own sentences and compares the programs on made-up files: with `typeshi count` where a `.shi` file can ask the same thing, and with a short reader in the same script for `at least`, `and`, `or` and numbers. `differential.json` has how many of each. The step from a rule to its sentence has a smaller test, on one rule with and without a row limit, in `tests/prove.rs`.
- **The model.** Rattle's model of an x86-64 processor and of Linux, at the pinned commit in `lean/proven/upstream.sh`. Its authors test its match with real machines and do not prove it. They call Rattle a research preview and ask people not to use it in production.
- **Lean's kernel**, version 4.33.1, and the machine it runs on.

## A second checker

AnTT, a proof checker with none of Lean's code, checks a separate and narrower proof in `lean/proven/antt`: one pass over any file counts the lines that begin with some bytes. It then accepts the 31 October counts and refuses a wrong one. It knows nothing of columns, quotes or the Linux program. The October file has one column and no quotes, so there the two meanings give the same numbers.

## Where it differs from `typeshi count`

The theorem is about the rows of a file. It does not know what day it is or which days are still filling in. So `typeshi prove` checks those first, in plain Rust: it refuses a day that is not over, and one of the newest days that the rule leaves out as `still_filling`. `--today` sets the day, as it does for `count`. For a day with no rows the program prints 0, where `count` prints no line. It also refuses a rule with a `vintage`: that rule picks one of several dated copies of the source, and the theorem is about one file.

The rest come from reading both, and the made-up files stay clear of them. The program looks at bytes and typeshi at Unicode text, so it does not trim the wider set of Unicode spaces from a cell. It does not skip a byte order mark, so a file that starts with one gives minus 1. It matches a column name in any case for ASCII letters only. A file whose last line is a lone carriage return can count as one more row toward the limit.

## Who else does this

[LeanExe](https://github.com/exaspec/leanexe) compiles programs written in a subset of Lean, including programs that read standard input, with theorems down to the machine code on several targets. It is broader and older than this. [Verified room rates](https://github.com/LukeLamb/verified-room-rates) proves a hotel's price rules in the Rattle language, and [FormSpec](https://github.com/shiqimei/formspec) proves code against written requirements. What is different here is narrow: the input is a sentence about a table that a person can read, and the output is one Linux file with one theorem from its bytes to that sentence.

Rattle's own compiler was not used. Building it takes 32 GiB of memory and four to six hours on 12 cores, by its guide, and this was built on 4 cores and 15 GB. Only its processor and Linux model is.
