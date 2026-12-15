# Codes on a noisy channel

Written by `node compression/noise.mjs` from `noise.json`. Do not edit by hand.

Each bit flips with probability e. Success is the exact expected share of the 494 test readings named right.

| code | bits | e = 0 | e = 0.01 | e = 0.05 | e = 0.1 |
|---|---:|---:|---:|---:|---:|
| Designed field code, no protection | 12 | 100% | 88.6% | 54% | 28.2% |
| Designed field code in three Hamming(7,4) blocks | 21 | 100% | 99.4% | 87.3% | 61.5% |
| Evolved, trained with 0% flips (mean of 3 seeds) | 8 | 81.4% | 75.1% | 54.1% | 35.1% |
| Evolved, trained with 5% flips (mean of 3 seeds) | 8 | 77% | 71.1% | 51.5% | 33.7% |
| Evolved, trained with 10% flips (mean of 3 seeds) | 8 | 69.5% | 64.3% | 46.7% | 30.7% |

The unprotected field code fails on any flip: it succeeds with probability (1 - e)^12. A Hamming(7,4) block comes back right exactly when at most one of its seven bits flips, so the protected code succeeds with probability ((1 - e)^7 + 7e(1 - e)^6)^3. Noise.lean proves the Hamming fact for every block and error pattern. Of the 12600 single flips of the unprotected code over all 1050 readings, 9650 (76.6%) land on another valid reading, so the receiver is wrong without knowing it; the rest give a code it can reject. Evolved codes can be wrong without noise, so their e = 0 column is below 100%.
