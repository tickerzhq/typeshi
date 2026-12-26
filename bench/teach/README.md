# The teaching loop

A model changes the language. Another model writes a primer for the result. A third, which has never seen the language and has no tools, reads only that primer and writes programs. The compiler and hidden data grade them. Run on 2026-12-24: three generations, 21 model calls (18 in the loop, 3 to test the agents), no API key and no money spent.

## The two questions

**Did the evolved language beat its parent?** Yes, in all three generations, on size. Nothing could be won on correctness: every version already solved every task.

**Did a cold model learn it from a primer another model wrote?** Yes. Two fresh learners per version, eight programs each, one try. All 48 programs in the three evolved versions passed, and all 48 compile to byte for byte the same output as the reference program.

| version | solved first try | tokens per solved program | with the primer | primer | the ten real programs |
|---|---|---|---|---|---|
| plain TypeScript | 16 of 16 | 561.9 | 607.3 | 363 | |
| version 0, typeshi as it is | 16 of 16 | 268.7 | 457.2 | 1,508 | 3,386 |
| generation 1, bare lines by position | 16 of 16 | 151.6 | 347.0 | 1,563 | 2,493 |
| generation 2, say only the unusual | 16 of 16 | 133.8 | 321.4 | 1,501 | 2,333 |
| generation 3, short urls | 16 of 16 | 123.0 | 320.8 | 1,582 | 2,275 |

Tokens are o200k_base. "Tokens per solved program" counts only the programs and is what the acceptance rule reads. "With the primer" adds the primer once per learner, spread over its eight programs. TypeScript's "primer" is only the interface to implement, since a model already knows the language. The last column is the total size of the ten real rules in the corpus (`node bench/teach/sizes.mjs`), with no model involved.

The same counter in the first and last version, both written by a cold learner:

```
no_cap POTHOLES {                                             POTHOLES 20261220 display report
    version 1 from "2026-12-20";                              Rulebook v0.2, 2026-10-04
    rulebook "Rulebook v0.2, 2026-10-04";                     Pothole reports filed with the city on the day, ...
    counts "Pothole reports filed with the city on ...";      Springfield 311 service requests
    unit "report" "reports";                                  data.springfield.example/311
    decimals 0;                                               Open data, CC0 1.0 Universal.
    grade display;                                            clean /terms
    source "Springfield 311 service requests" {               The city waives all rights in this data.
    ... the rest                                             csv /311/potholes.csv
                                                              day opened_at
                                                              count
                                                              +1 the city's file
```

## Read these numbers with care

- **The tasks were too easy to show a gain in correctness.** Every arm solved everything, so this set could only have shown a loss.
- **Generation 3 is a tie once the primer counts** (320.8 against 321.4). It was accepted because the rule, fixed beforehand, reads program tokens only.
- **Generation 3 is flattered by the tasks.** The page, terms and data file of every held-out task share one host, which its shortening rewards: 8% smaller there, 2.5% on the ten real programs. The proposer never saw the tasks. Over all three generations the real programs shrink 33%, against 54% for the learners' answers.
- **There is little left to win this way.** The facts each program has to quote are about 110 tokens. Generation 3's 123 are mostly those.
- **Small samples.** Two learners and 16 programs per version. Both learners wrote almost the same tokens every time, so this is closer to one observation than to sixteen.
- **One model family.** Proposer, teacher and learners are all model A. Nothing here says another family would learn it.
- **The original typeshi is public**, so version 0's learners may have seen it. A probe said it did not know the language, which is weak evidence. The evolved syntax did not exist before this run, so it is the cleaner test.
- **Generation 2 leaves things out silently.** A rights line with no date means "read on the day the rule applies from". A writer who forgets the date gets a valid program with a wrong fact. No learner did, but it is a real cost of defaults.
- **TypeScript had the harder job.** It has to write the CSV and JSON readers that typeshi's compiler already has. Its learners could share that code across all eight programs, and it is counted once.
- **What Lean proves is a model.** The proposer writes the model of its own construct and proves nothing is lost in it. That the JavaScript does the same is tested on 18 programs, not proven.
- **The evolved versions are front ends.** Each is a module that turns its text into base typeshi. The Rust compiler does not read them, and this does not change typeshi's grammar.

## What failed

- **g1a was rejected at the gate**: its module began with `export` and the sandbox runs a plain script. The prompt said "module", so the harness shares the blame. With that word removed it passes the gate. The rejection stays in the ledger, and g1b is the next attempt, with the reason in its prompt.
- **The hidden data was missing from the repository at first.** A line in `bench/.gitignore` kept the eight data files out, so a fresh clone could not regrade. They were added after the runs. The protocol commit already held the hash of each, and the files match, so they are the ones the answers were graded on.
- **The first plan for the agents did not work.** Agents in `.claude/agents` load when a session starts, so the session that wrote them could not start them by name. They were run with `claude -p --agent` instead, one process per agent.
- **An empty tool list is not isolation by itself.** See below.

## Is the learner really cold?

`.claude/agents/cold-learner.md` sets `tools: []`. It was tried three times, with a prompt asking the agent to list its tools, read `AGENTS.md` and quote everything it had been given:

- Run inside this repository, it had no tools and could not open a file, but Claude Code had already put the whole of `AGENTS.md` in its context.
- Run from an empty directory, it had no tools and no repository text. It still gets the account's context, the date and the working directory, none of it about the language.
- Started by the Agent tool of a session in this repository, which lists it as having all tools, it had only the tool that hands back its report. It could not open a file, but it had the whole of `AGENTS.md` in its context. Do not run learners that way. This was tried after the last generation.

So `loop.mjs` runs every agent from a new empty directory and refuses an answer that took more than one turn. This is a check of what the agent reported plus the turn count, not a proof.

## One generation

1. **Propose.** The proposer sees the reference, the parent's module, scores, past rejections with reasons and five corpus programs. It writes one change as a JavaScript module: `contract` (base typeshi to the new text) and `expand` (back). It is not picking from a list.
2. **Gate on meaning.** Ten real rules and the eight hidden references must come back token for token, comments aside, and compile to byte-identical output in every target. Eight broken programs must still be refused with the same codes. A change that leaves out any literal is a construct, and its Lean file goes through the proof gate of `typeshi evolve`: no warnings, no `sorry`, standard axioms only.
   Checking a Lean file runs it, so one nobody has read runs in [bubblewrap](https://github.com/containers/bubblewrap) (no network, environment or home folder, and only its own temp folder to write to) or is refused. The two proofs from this run were read and are named by hash in `lib.mjs`. The box protects the machine, not the verdict: read a new proof before believing it.
3. **Teach.** A teacher writes the primer, at most 2,000 tokens, with the same prompt for every version. It never sees the tasks.
4. **Score.** Two cold learners each write all eight programs in one reply. A program passes when it compiles, carries every fact word for word and gives the expected readings on hidden data. The data has bad dates, repeats, conflicts, missing members and rows on the wrong day. TypeScript is graded on the same facts and readings, not on resembling typeshi.
5. **Record.** `ledger.json` holds each entry's parent hash, change, primer hash, scores and verdict, and the hash of the entry before it.

`protocol.json` fixed the tasks, tokenizer, metric and acceptance rule, with the hash of every file they depend on, in commit `720a0bf`, made before the first scored run. Its push was refused at first (the branch name was taken), so on GitHub it appears after the baseline ran and before generation 1 was proposed. Until then the order rests on the commit's own time and the times in `runs/`.

`protocol.json` has not changed. `amendments.json` lists the two harness files that did, after the last run: `typeshi evolve` had since been made to refuse a proposal with no benchmark (#127), so the loop now reads its proof gate alone, and text now enters the sandbox as a value, as CodeQL asked. Codex's reviews then found five bugs that touched no verdict: near-ties were compared after rounding, a primer over the cap stayed pending, a word left out could hide inside a longer one, a wrong seasonal adjustment passed, and one kind of code fence was misread. No task, metric or rule changed, and the ledger is the same byte for byte.

## Check it yourself

```
(cd site && npm ci)
export TYPESHI_BIN="$(bench/teach/compiler.sh)"  # builds the compiler the answers are graded with, from its pinned commit
node bench/teach/loop.mjs regrade              # grades every raw answer again and compares ledger.json. No model, no network
node --test bench/test/teach-loop.test.mjs
```

The compiler is pinned because the language has changed since. The learners were taught that a row keyed on another day is skipped, and the hidden files of RECALLS and BIGQUAKES each hold one such row. Today's compiler refuses those two files for `count rows` ([why](../../docs/rules.md#counting-rows)), so it would mark right answers wrong.

`runs/<run>/` holds every prompt, raw answer and token count. Regrading proves the grades and the arithmetic. It cannot prove which model wrote an answer.

## Next

A harder task set, fixed in its own commit, where version 0 does not already score 16 of 16. Until then the loop can only make the language shorter.
