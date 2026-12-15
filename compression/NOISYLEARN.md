# Learning on a noisy channel

Written by `node compression/noisylearn.mjs` from `noisylearn.json`. Do not edit by hand.

The agents live on a channel that flips each bit with probability 0.05, in the messages they are scored on and in their lessons. Exact expected success on the 494 test readings, means of 3 seeds, 10000 generations. Single flips corrected: of every reading in the 945 reading domain and every bit of its message, the share where one flip still decodes right.

| code | bits | e = 0 | e = 0.01 | e = 0.05 | e = 0.1 | single flips corrected |
|---|---:|---:|---:|---:|---:|---:|
| Designed field code, no protection | 12 | 100% | 88.6% | 54% | 28.2% | 0% |
| Designed field code in three Hamming(7,4) blocks | 21 | 100% | 99.4% | 87.3% | 61.5% | 100% |
| Evolved by parts (7, 3, 2), evolution only | 12 | 90.6% | 83.1% | 58.2% | 36.5% | 6.9% |
| Evolved by parts (7, 3, 2), Lamarckian learning | 12 | 91.8% | 84.6% | 60.4% | 38.7% | 11.3% |
| Evolved by parts (10, 4, 2), evolution only | 16 | 92.5% | 82.8% | 52.6% | 29% | 9.4% |
| Evolved by parts (10, 4, 2), Lamarckian learning | 16 | 96.2% | 91.4% | 71.7% | 49.5% | 33.4% |

NoisyLearn.lean holds the 16 bit protocol of the Lamarckian learning arm, seed 3, and proves that 732 of the 945 domain readings come back with no flip and that 6376 of the 15120 single flips still decode right. The designed rows come from noise.json; Noise.lean proves the Hamming code corrects every single flip.
