# Closing the gap at 12 bits

Written by `node compression/converge.mjs` from `converge.json`. Do not edit by hand.

The code names the parts: 7 bits index, 3 band, 2 direction, so 100% is possible. Means of 3 seeds, 10000 generations. Learning arms tell each receiver the meaning of 4 messages a generation. The domain is the 945 readings built from values seen in training.

| arm | train | test | new readings | domain | seeds reaching every train reading | first generation (each seed) |
|---|---:|---:|---:|---:|---:|---|
| Evolution only | 95.4% | 94.8% | 70.3% | 59.9% | 0 of 3 | never, never, never |
| Darwinian learning | 93.8% | 93.2% | 72.1% | 62.9% | 0 of 3 | never, never, never |
| Lamarckian learning | 99.7% | 99.3% | 91% | 86.7% | 3 of 3 | 4250, 5750, 2000 |

Converge.lean holds the final protocol of the lamarckian learning arm, seed 3, and proves it gets 945 of the 945 domain readings through: it encodes each part, decodes the message, and compares. converge.shi is the same protocol in typeshi.
