# Compression: agents that stop speaking words

What happens to a message between two agents when nobody makes them use human words? This
folder measures it. Two populations evolve a shared code under a fixed bit budget, and the
result is scored against English, JSON, compressed JSON and the information floor, on real
Tickerz readings. The code they end up with is translated back into typeshi so a person can
read it, and Lean checks the translation.

The numbers are in [RESULTS.md](RESULTS.md) and [results.json](results.json). Both are written
by `node compression/run.mjs`; nothing in them is typed by hand.

## The task

A reading is what one agent would tell another about a Tickerz index: which index, the band
its period fell in (Quiet, Normal, Elevated, High, Rare) and whether the value went up, down
or nowhere. The readings come from the public `GET https://tickerz.com/api/indices`, saved
byte for byte in [data/](data/) on 2026-12-14; its sha256 is in results.json. For every index
the earlier two thirds of its banded periods train and the last third test, so the test holds
combinations the agents never saw.

A sender sees one reading and sends a message of B bits. A receiver sees only the message and
names a reading. Success is an exact match.

## The agents

Each sender is a table from reading to code, each receiver a table from code to reading. Neither
sees the other's table. Every generation each sender talks to four random receivers; both sides
score by the readings that got through. The better half of each population survives and
breeds by uniform crossover and one mutation. 48 of each, 10,000 generations, 3 seeds, budgets
1 to 9 bits. Mutations draw readings in proportion to how often they occur, which both sides
can observe from the world; nothing else is shared.

## Baselines

- **English**: one sentence per reading, UTF-8.
- **JSON**: `{"ticker":..., "band":..., "direction":...}`, UTF-8.
- **gzip and brotli**: the whole test stream of JSON compressed at the highest setting, divided
  by the number of readings. This is the strongest general purpose baseline: the compressor
  sees all the messages at once, which a single message never does.
- **Designed field code**: 7 bits for the index, 3 for the band, 2 for the direction. What a
  person would write first.
- **Entropy**: the Shannon entropy of the readings' frequencies. No lossless code for draws
  from them averages fewer bits.

## What it shows (first run)

- Evolution finds the best possible code at small budgets: from 1 to 5 bits every seed ends
  within one reading of the ceiling (the most frequent 2^B readings). At 8 bits it reaches 89.4% of train
  readings against a ceiling of 99.4%. The gap is the long tail: a rare reading needs a sender
  and a receiver to agree on it by chance, and the learning curve in results.json is still
  rising at 10,000 generations.
- At 8 bits, close to the 7.6 bit entropy floor, the evolved code passes 81% of test readings.
  JSON needs 413 bits for the same message, English 334, and brotli over the whole stream 18.2.
- The evolved code cannot say anything new. It is holistic: one code per whole reading, so a
  test reading that never occurred in training fails, while the 12 bit designed code, which
  spends a field on each part, handles every combination. 7.5% of test readings are new.

That last point is where the second experiment starts.

## Naming the parts (second run)

[compose.mjs](compose.mjs) measures a compositional code, one field each for the index, the band
and the direction, three ways. Numbers in [COMPOSE.md](COMPOSE.md) and [compose.json](compose.json).

- **Exactly.** Whole train readings carry 7.595 bits; the three parts carry 8.222 bits between
  them. With ideal coding of each, naming the parts costs exactly that 0.628 bit difference
  over coding whole readings, because the parts are not independent (an index has its usual bands).
- **Designed.** On the test readings a Huffman code per part averages 8.862 bits and gets every
  reading through, new ones included. A Huffman code over whole readings, escaping to the parts
  for a new one, averages 8.646. Naming the parts costs 0.216 bits a message here, against 18.2
  for brotli over the JSON stream. [Compose.lean](Compose.lean) checks the per part code: each
  part's words are prefix free, and the 494 test readings encode to exactly the stated number of
  bits and decode back to themselves, and that all 1,050 readings the parts can form, seen or
  not, encode and decode back to themselves.
- **Evolved.** With the same reward, populations and 10,000 generations as the holistic run, at
  8 bits the code that names the parts gets 83.1% of test readings through against 81.0%, and
  44.1% of the readings never seen in training against none. At 12 bits it reaches 94.9%.

So the language the agents should evolve toward is not a list of whole messages. Naming the
parts costs a fraction of a bit and is the only way to say something new.

## The translation

The 8 bit protocol from seed 1 is written out as [protocol.shi](protocol.shi): a dictionary of
code to reading and a `decode` function. [Protocol.lean](Protocol.lean) holds the same
dictionary with the sender's table and proves, by evaluation in the Lean kernel, that the
dictionary is a function, every code fits in 8 bits, the protocol gets exactly the stated
number of train readings through, and that number is at most the ceiling for 8 bits.
`tests/compression.rs` compiles the Rust that protocol.shi expands to and checks that its
`decode` gives back exactly the Lean dictionary for all 256 codes, and that every committed
file here is what a fresh run writes.

## A noisy channel (third run)

[noise.mjs](noise.mjs) flips each bit with probability e and computes every code's exact expected
success on the test readings. Numbers in [NOISE.md](NOISE.md) and [noise.json](noise.json).

- The 12 bit field code fails on any flip: 88.6% at e = 0.01, 54% at 0.05. Worse, 76.6% of single
  flips turn one valid reading into another, so the receiver is wrong without knowing it.
- Spending 9 more bits on three Hamming(7,4) blocks (21 bits) holds 99.4% at e = 0.01 and 87.3% at
  0.05. [Noise.lean](Noise.lean) proves that a block decodes right exactly when at most one of its
  seven bits flipped, for all 16 blocks and all 128 error patterns, which gives the closed form.
- Evolution did not find redundancy by itself. With the same search as the first run, codes
  trained on a channel that flips 5% or 10% of bits score below the code trained on a clean
  channel at every noise level, including the noise they lived with (51.5% and 46.7% at 0.05,
  against 54.1%). Noisy rewards slow the agreement between populations more than they teach
  robustness. A designed error correcting code still beats anything evolution found here.

## Closing the gap at 12 bits (fourth run)

At 12 bits the code by parts can name every reading, yet evolution alone stopped near 95%.
[converge.mjs](converge.mjs) tests whether learning during an agent's life closes the gap.
Numbers in [CONVERGE.md](CONVERGE.md) and [converge.json](converge.json).

Each generation a receiver hears four messages from random senders and is told what each meant,
as a listener in a referential game learns after a miss. Senders never learn. Three arms, same
seeds and 10,000 generations:

- **Evolution only**: 95.4% of train readings, 94.8% of test, 70.3% of new test readings. No seed
  ever gets every train reading through.
- **Darwinian learning** (receivers are scored after learning, children inherit the tables they
  were born with): slightly worse, 93.8% train and 93.2% test. Learning hides the differences
  selection needs, so there is no Baldwin effect here.
- **Lamarckian learning** (children inherit what was learned): 99.7% train, 99.3% test and 91.0%
  of new readings. Every seed gets every train reading through at some generation (4,250, 5,750
  and 2,000). Seed 3 ends lossless on all 945 readings that can be built from values seen in
  training, including the 37 new test readings.

[Converge.lean](Converge.lean) holds seed 3's six tables and proves, reading by reading, that all
945 domain readings come back exactly. [converge.shi](converge.shi) is the same protocol in
typeshi; `tests/compression.rs` compiles it and checks its encoder and decoder against the Lean
tables on every value and every code, and recounts the 945.

## Learning on a noisy channel (fifth run)

[noisylearn.mjs](noisylearn.mjs) puts the fourth run's Lamarckian learning on the third run's
noisy channel: every message the agents are scored on and every lesson flips each bit with
probability 5%. A lesson about a corrupted message teaches the receiver to map the corrupted code
back to the right reading, so codes near a word can come to mean the same thing, if there are
spare codes for it. Numbers in [NOISYLEARN.md](NOISYLEARN.md) and [noisylearn.json](noisylearn.json).

- At 12 bits (7, 3, 2) there is almost no spare room: Lamarckian learning gets 60.4% of test
  readings through at 5% flips against 58.2% for evolution alone, and corrects 11.3% of single
  flips against 6.9%.
- At 16 bits (10, 4, 2) it grows error correction by itself: 71.7% at 5% flips against 52.6% for
  evolution alone, and 33.4% of single flips still decode right against 9.4%. That beats the
  unprotected 12 bit field code (54.0%) but not three Hamming(7,4) blocks, which spend 21 bits for
  87.3% and correct every single flip.
- [NoisyLearn.lean](NoisyLearn.lean) holds the best 16 bit protocol (seed 3) and proves that 732
  of the 945 domain readings come back with no flip and 6,376 of the 15,120 single flips still
  decode right. `tests/compression.rs` recounts both from the Lean tables.

So learning finds part of what a designed code gives, in fewer bits than Hamming spends, but
not all of it within 10,000 generations.

## Several readings in one message (sixth run)

Every earlier run sent one reading per message. [sequences.mjs](sequences.mjs) lets a message
carry a window of readings of one index, naming the index once and, optionally, coding each
reading given the one before. Numbers in [SEQUENCES.md](SEQUENCES.md) and
[sequences.json](sequences.json).

- The index is the expensive part (5.9 bits of entropy) and a window names it once. A lossless
  code then costs at best 4.35 bits per reading in windows of 4, 3.68 in windows of 8 and 3.04 over each
  index's whole test stretch, against 8.86 for one reading per message and 18.2 for brotli over
  the JSON stream.
- The previous reading helps less than it seems. It lowers the entropy of band and direction
  from 2.24 to 2.00 bits, but the designed context code saves only 0.1 bits per reading over the
  whole stretch, and with one reading per message it costs 0.28 bits more, because the code for the
  head of a window is learned from few examples.
- Evolved agents gain from memory only at 3 bits per reading (94.2% of test readings against
  92.2%). At 2 and 4 bits the larger tables of an agent with memory converge more slowly in 3,000
  generations, and a receiver that misreads one reading carries the mistake into the next.
- [Sequences.lean](Sequences.lean) proves the context code prefix free in every context, and that
  the 63 whole test stretches encode to exactly 1,502 bits and decode back to themselves.

## Prior work

- Tucker, Levy, Shah, Zaslavsky, [Trading off utility, informativeness and complexity in emergent communication](https://proceedings.neurips.cc/paper_files/paper/2022/hash/8bb5f66371c7e4cbf6c223162c62c0f4-Abstract-Conference.html) (NeurIPS 2022), and Chaabouni et al., [Communicating artificial neural networks develop efficient color-naming systems](https://www.pnas.org/doi/10.1073/pnas.2016569118) (PNAS 2021): emergent codes sit near the information bottleneck frontier, and discreteness pushes them there.
- Zou et al., [Latent collaboration in multi-agent systems](https://arxiv.org/abs/2511.20639) (2025), Du et al., [Enabling agents to communicate entirely in latent space](https://arxiv.org/abs/2511.09149) (2025), Zheng et al., [Thought communication in multiagent collaboration](https://arxiv.org/abs/2510.20733) (NeurIPS 2025), and Ramesh and Li, [Communicating activations between language model agents](https://proceedings.mlr.press/v267/ramesh25a.html) (ICML 2025): LLM agents that exchange hidden states instead of tokens. They report savings against text; this folder adds the comparison they leave out, against compressed text and the entropy floor.

## Reproduce

```sh
node compression/run.mjs           # about 75 seconds, rewrites the four outputs
node compression/run.mjs --check   # the same run, fails if a committed file differs
node compression/compose.mjs       # about 100 seconds, the second run
lean compression/Protocol.lean     # Lean 4.36.0, as lean-toolchain pins
lean compression/Compose.lean
node compression/noise.mjs         # about 75 seconds, the third run
node compression/converge.mjs      # about 100 seconds, the fourth run
lean compression/Converge.lean
node compression/noisylearn.mjs    # about 4 minutes, the fifth run
lean compression/NoisyLearn.lean   # about 75 seconds
node compression/sequences.mjs     # about 4 minutes, the sixth run
lean compression/Sequences.lean
lean compression/Noise.lean
cargo test --test compression
```
