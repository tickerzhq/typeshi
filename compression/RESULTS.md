# Compression frontier: evolved codes for Tickerz readings

Written by `node compression/run.mjs` from `results.json`. Do not edit by hand.

1096 train and 494 test readings from 70 indexes in the 2026-12-14 snapshot. 457 of the 494 test readings (92.5%) are a state seen in training; the rest are new combinations.

| channel | bits per message | test success | handles a new combination |
|---|---:|---:|---|
| English sentence | 334.3 | 100% | yes |
| JSON object | 413.4 | 100% | yes |
| JSON stream, gzip -9, per message | 20.8 | 100% | yes |
| JSON stream, brotli 11, per message | 18.2 | 100% | yes |
| Designed field code (index, band, direction) | 12 | 100% | yes |
| Evolved, 1 bit budget (mean of 3 seeds) | 1 | 2.2% | no |
| Evolved, 2 bit budget (mean of 3 seeds) | 2 | 4.3% | no |
| Evolved, 3 bit budget (mean of 3 seeds) | 3 | 7.5% | no |
| Evolved, 4 bit budget (mean of 3 seeds) | 4 | 14.2% | no |
| Evolved, 5 bit budget (mean of 3 seeds) | 5 | 25.7% | no |
| Evolved, 6 bit budget (mean of 3 seeds) | 6 | 46.5% | no |
| Evolved, 7 bit budget (mean of 3 seeds) | 7 | 70.9% | no |
| Evolved, 8 bit budget (mean of 3 seeds) | 8 | 81% | no |
| Evolved, 9 bit budget (mean of 3 seeds) | 9 | 81.2% | no |

Entropy of the train readings: 7.595 bits. Of the test readings: 7.415 bits. No lossless code for draws from these frequencies averages fewer bits.

| budget | best possible train success | evolved train success |
|---:|---:|---:|
| 1 | 2.6% | 2.6% |
| 2 | 4.9% | 4.9% |
| 3 | 9.2% | 9.2% |
| 4 | 17.2% | 17.2% |
| 5 | 31.4% | 31.4% |
| 6 | 54.1% | 53.6% |
| 7 | 81.1% | 79.1% |
| 8 | 99.4% | 89.4% |
| 9 | 100% | 90.7% |

Best possible: a fixed length code of B bits can name at most 2^B states, so it succeeds at most on the 2^B most frequent train states. The 8 bit protocol from seed 1 is written out as `protocol.shi` (175 words) and checked in `Protocol.lean`.
