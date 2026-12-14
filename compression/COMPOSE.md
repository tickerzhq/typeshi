# The price of naming the parts

Written by `node compression/compose.mjs` from `compose.json`. Do not edit by hand.

Entropy of whole train readings: 7.595 bits. Index 5.895, band 1.144, direction 1.183: 8.222 bits together. A code that names each part separately pays at least 0.628 bits a message more than the best code for whole readings, because the parts are not independent.

37 of the 494 test readings (7.5%) never occurred in training.

| designed lossless code | bits per test reading | test success |
|---|---:|---:|
| Huffman over whole readings, escape to the parts for a new one | 8.646 | 100% |
| Huffman per part (index, band, direction) | 8.862 | 100% |
| Fixed field code | 12 | 100% |

| budget | split (index, band, direction) | ceiling of the split, train | evolved by parts, train | evolved by parts, test | by parts, new readings | evolved holistic, test |
|---:|---|---:|---:|---:|---:|---:|
| 8 | 6, 1, 1 | 89.6% | 83.1% | 83.1% | 44.1% | 81% |
| 10 | 6, 2, 2 | 99.5% | 88.1% | 87.4% | 64.9% | not run |
| 12 | 7, 3, 2 | 100% | 95.5% | 94.9% | 67.6% | not run |

Means of 3 seeds, 10000 generations, the same search as the holistic code in results.json. The per part Huffman code is written out and checked in Compose.lean.
