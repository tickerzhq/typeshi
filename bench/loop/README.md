# The thinking test, the other languages, and the loop

Three experiments on 24 new tasks ([tasks.mjs](tasks.mjs)) that no model had seen. The learners are open models on Amazon Bedrock.
A program counts only if it is right on about 65 hidden inputs, in one try.

## Does thinking help a model use a new language?

One model, gpt-oss-20b, 16 learners a cell, 3,456 answers, 8.47 USD. Rules and tasks were pushed before the first answer ([think.json](think.json)).

| Right, of 384 | Low effort | Medium effort |
|---|---|---|
| The starting language (v0) | 60 (15.6%) | 192 (50.0%) |
| The redesigned language (g1b) | 134 (34.9%) | 253 (65.9%) |
| TypeScript | 200 (52.1%) | 294 (76.6%) |

- **The planned main comparison failed.** It was high effort against low. At high effort 1,092 of 1,152 answers ran into the limit of 16,000 tokens before they
  were finished, so those numbers measure the limit. They are in `runs/think/results.json` and nothing is claimed from them.
- Medium against low was not planned. It is reported because only 70 of 1,152 medium answers were cut off.
- The redesign beat the starting language at low effort by 19.3 points (p = 0.0001) and at medium by 15.9 (p = 0.0031). At low effort this repeats
  the 20 points of [bench/gpu](../gpu/BEDROCK.md) on new tasks.
- More thinking helped every language, by 24 to 34 points. It did not make the redesign's lead larger (p = 0.63).
- TypeScript beat the redesign at low effort by 17.2 points (p = 0.0017) and at medium by 10.7 (p = 0.0116).
- This is one model. On qwen3-coder-30b and ministral-3-8b the redesign showed no gain.

## How do the languages agents already use do?

Python, Go, Rust and Ruby, asked the same way with the same three lessons ([langs.json](langs.json)): 3,072 answers, 1.32 USD.
TypeScript and tock are the low-effort numbers above, from a run some minutes earlier.

| gpt-oss-20b, low effort | Right, of 384 | Redesigned tock against it |
|---|---|---|
| TypeScript | 200 (52.1%) | 17.2 points behind, p = 0.0017 |
| Python | 185 (48.2%) | 13.3 points behind, p = 0.0137 |
| Ruby | 171 (44.5%) | 9.6 points behind, p = 0.10 |
| Rust | 162 (42.2%) | 7.3 points behind, p = 0.11 |
| **tock, redesigned** | 134 (34.9%) | |
| Go | 131 (34.1%) | 0.8 points ahead, p = 0.91 |

The models have trained on the other five for years and learned tock from one page. Go lost 103 programs and Rust 87 because they did not compile.
The p values are not corrected for their number.

The first grading of this run threw away 143 answers of qwen3-coder-30b that left out the opening code fence and wrote the closing one. The reader now takes
them, by one rule for every language. It moved Python from 48 to 62 and Ruby from 77 to 88 of 384 on that model, changed nothing for gpt-oss-20b or the thinking
test, and one program in the 18,000 of bench/gpu.

Speed is measured in [bench/compiler](../compiler/README.md).

## The loop

[loop.mjs](loop.mjs) improves the language with no person in it. A model edits the interpreter or the primer after seeing where learners failed, a gate and
a replay of old programs check the edit, new learners try it, and which kinds of edit get asked for is learned from what worked. The best version then sits an exam
on the 24 tasks, which the loop never sees. Its rules were pushed before it started ([loop.json](loop.json)).

**It did not make the language better.** Nine rounds, 28 new versions, 10.50 USD, on 2026-12-25.

| Right, of 384 | qwen3-coder-30b, the learner it was tuned on | gpt-oss-20b, low effort, never used as a learner |
|---|---|---|
| The starting language (v0) | 33 (8.6%) | 74 (19.3%) |
| The redesigned language (g1b) | 46 (12.0%) | 134 (34.9%) |
| The loop's best version | 44 (11.5%) | 134 (34.9%) |
| TypeScript | 92 (24.0%) | 213 (55.5%) |

- The rule was: better than v0 and than g1b on qwen3-coder-30b, both with p < 0.05. It was 2.9 points ahead of v0 (p = 0.47) and 0.5 points behind g1b (p = 0.88).
- The version it chose is g1b with three small edits to the primer. The interpreter is the same.
- The designers were gpt-oss-20b and qwen3-coder-30b, the open models the AWS role allows. 26 of their 54 proposals were refused, most because the edit was not in the format or named
  lines that are not there. g1b itself came from a stronger model.
- On gpt-oss-20b g1b beat v0 again, for the third run. The second and third used the same 24 tasks.
- A flaw in the loop: the learner it was tuned on had shown no gain from a redesign before, so there was little for the loop to see.

Every version, proposal and answer is in `runs/loop`.
