# A compiler for the redesigned language

The language a model redesigned (`g1b`, "Second Try", in [bench/solve](../solve/README.md)) ran on an interpreter in JavaScript that read the
whole program again for every input. This compiles it to native code, through Rust. On programs a model wrote, it went from 246
microseconds an input to 0.76, and it was the fastest of the six languages measured.

## Speed, 2026-12-25

The same model (gpt-oss-20b, low effort) wrote every program here, for [24 tasks no model had seen](../loop/tasks.mjs). Only right programs count,
up to three for each language and task, on the 14 tasks that every language has a right program for.

| Language | Microseconds an input, geometric mean | Median task | Time against tock | Fastest on |
|---|---|---|---|---|
| **tock, compiled** | 0.76 | 0.55 | 1.00 | 7 |
| Rust | 0.93 | 0.72 | 1.23 | 5 |
| Go | 1.11 | 1.02 | 1.47 | 1 |
| TypeScript | 1.43 | 1.18 | 1.89 | 1 |
| Python | 3.06 | 2.25 | 4.04 | 0 |
| Ruby | 5.65 | 4.84 | 7.47 | 0 |
| tock, interpreted | 245.86 | 247.76 | 325.20 | 0 |

What this does and does not say:

- These are programs a model wrote in one try, not the best program each language can have. A person who tunes the Rust would beat this.
- tock is slower than Rust on 5 of the 14 tasks. Fourteen tasks are too few to call its lead over Rust settled. The worst is a search that keeps its places in a map keyed by lists.
- Tock's memory for a run is one block that is thrown away at the end. The other languages manage memory as they do by default.
- Every program gets decoded JSON and gives back JSON values, in its own language's usual form. Building, starting and decoding are not timed.
- Building this way takes longer than for Rust: 4.5 seconds a program against 1.1, because the runtime is built again each time. `quick` below does not.
- One machine, a shared one with 4 cores. Programs took turns over five rounds and the best round of each counts.

`node bench/compiler/time.mjs 0 1` measures it again and `time.mjs table` prints it from `runs/`.

## Building sooner

`tock.mjs quick` and `run` build the runtime once, keep it in `~/.cache/tock`, and then build only the program. On six of the tasks, one build each on
Dec 26 2026, a program took 230 to 374 milliseconds in place of about 2,200 (the median of the full build that day, on a quieter machine than the
table's). The quick program ran slower on all six, by 5 to 34%, so `build` stays the full one and the table above is about that. The first quick build adds about 2 seconds for the
runtime. Linking was 45 to 122 milliseconds of a quick build. The rest is Rust compiling the program.

## Does it do the same?

A compiled program must give the interpreter's answer, and must stop where the interpreter stops: by an error, by too many steps (about 3 million)
or by calls too deep (400).

- 3,370 programs that models wrote, on every hidden input: 217,427 results, 31,822 of them stops. The same.
- 147 programs written to be hard, 16,634 results: the same.

- Miri, Rust's checker of memory use, found no fault in 165 of these programs (`node bench/compiler/miri.mjs`). `rt.rs` manages its memory by hand, so this is checked apart.

`node bench/compiler/check.mjs models` and `check.mjs cases` run both again. This is testing, not a proof. The differences known:

- A map inside a key, or `push`, `slice`, `sort` or `reverse` called under another name, is reported as not compiled. So are inputs with numbers that are not whole.
- `sort` with a comparing function may compare in another order. That shows only if the function contradicts itself, or if the step limit falls inside the sort.
- A run may use 3 GB of memory, then it stops.

## How it works

`compile.mjs` reads a program with the interpreter's own parser and writes Rust. `rt.rs` is what the program runs on.

- A value is 16 bytes and is copied. Lists, maps and texts live in one arena, so nothing is counted or collected during a run.
- A text is a view: taking a part of one copies nothing, and adding to the last one made extends it in place.
- Steps are added up when the program is compiled, for each stretch of code that always runs whole, so the limit falls where the interpreter's does.
- A program with several attempts at `main` runs its own examples once, when it starts, to choose the order. The interpreter did that for every input.

```sh
node bench/compiler/tock.mjs run program.txt input.json    # compile, run, print the answer
node bench/compiler/tock.mjs build program.txt ./program   # keep the native program
node bench/compiler/tock.mjs quick program.txt ./program   # the same answers, built sooner, slower to run
```

It needs `rustc` 1.88 or newer. This is the language of the experiments in `bench/`, not the `.shi` language that the `tock` command compiles.
