# Several readings in one message

Written by `node compression/sequences.mjs` from `sequences.json`. Do not edit by hand.

Entropy of train readings: index 5.895 bits, band and direction 2.236 bits, band and direction given the reading before 1.995 bits.

Designed lossless codes on the 494 test readings of 63 indexes, in bits per reading. Each message names its index once by Huffman. One reading per message with a Huffman code per part takes 8.862 bits; brotli over the JSON stream 18.2.

| readings per message | messages | band and direction alone | with the previous reading as context |
|---|---:|---:|---:|
| 1 | 494 | 8.31 | 8.585 |
| 2 | 275 | 5.672 | 5.789 |
| 4 | 165 | 4.35 | 4.358 |
| 8 | 112 | 3.719 | 3.68 |
| each index's whole test stretch | 63 | 3.136 | 3.04 |

Evolved codes for band and direction, 3000 generations, means of 3 seeds. The receiver decodes with its own last answer as context.

| bits per reading | memory | best possible, train | evolved, train | evolved, test |
|---:|---|---:|---:|---:|
| 2 | none | 89.6% | 88.5% | 88.1% |
| 2 | previous reading | 93% | 90.8% | 87.8% |
| 3 | none | 99.2% | 92.4% | 92.2% |
| 3 | previous reading | 99.7% | 96.5% | 94.2% |
| 4 | none | 100% | 98.4% | 97.2% |
| 4 | previous reading | 100% | 96.7% | 94.5% |

Sequences.lean holds the context code and proves it prefix free in every context, and that the 63 whole test stretches encode to exactly 1502 bits and decode back to themselves.
