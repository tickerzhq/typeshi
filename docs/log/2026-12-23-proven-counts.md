# 2026-12-23: typeshi prove, a count with its own proof

## What is new

- `lean/proven/`: a compiler, written and proved in Lean, from one sentence about a table to a Linux program. One theorem, `rule_correct`, covers every rule in the subset and every file under 2^61 bytes, down to the bytes of the program and the read, write and exit calls of a modelled Linux.
- `typeshi prove <rule> <data> --day <date>`: the same for one day of a `.shi` counting rule, with the certificate checked before the program runs.
- `labs/app/proven`: a visitor picks a day of October 2026, watches the real program bytes count the file in the page, changes a row, and reads what Lean said to five broken certificates. Unlinked and out of search until it is reviewed.

## What was run

- `sh lean/proven/check.sh all`: 33 certificates accepted by Lean's kernel and 33 programs run on this processor. The 31 days of October 2026 print the 31 permit counts Tickerz published (`site/public/recount/perm.json`).
- `sh lean/proven/check.sh` in an empty folder, with the model built from its source: 6 minutes and 4.7 GB of memory at most, on 4 cores. Lean and the copy of Rattle were already on the machine.
- The USGS file has 562 events of magnitude 4.5 or more, read once on December 23, 2026. The program counts 156 earthquakes of magnitude 5 or more in November, and the Survey's own count service said 156 within the same hour. Tickerz showed 154, as it read the catalogue on December 21, and settles on 161, the number it published first. The Survey keeps revising the catalogue.
- `lean/proven/differential.py`: the numbers of its runs are in `lean/proven/differential.json`.
- Three programs also ran on the model itself, with Rattle's `x86-run`. They printed what they print on this processor: 23 for December 7, 65 for October 6 and 156 for the earthquakes.
- `lean/proven/antt/check.py`: AnTT, a second proof checker, accepts a separate proof that one pass counts the lines that begin with some bytes, and the 31 printed counts, and refuses a wrong one.

## What went wrong on the way

- The first certificates needed over 12 GB in Lean's kernel and were killed. The compiler measured each block again at every jump. `Proven/Fast.lean` adds the sizes up once and is proved to give the same program: under 4 GB for a day of permits, under 5 GB for the earthquake rule.
- Rattle's own compiler was not built. Its guide asks for 32 GiB of memory and hours on 12 cores.

## Docs read

- Rattle at commit `3237c1496bb7566637d2bacf51c67d8c984d4e56`: `x86-model/README.md`, `x86-model/x86-demo/README.md`, `x86-model/x86-run/README.md`, `x86-model/x86-user/docs/CLAIM.md`, `rattle/README.md`, and the AnTT primer.
- The FDSN event service of the US Geological Survey, https://earthquake.usgs.gov/fdsnws/event/1/. Its data is in the public domain.
- LeanExe, Verified room rates and FormSpec, credited in `docs/proven.md`.
- Next.js 16.4 metadata (`robots`) from the installed package's own docs.

## Open

- CI does not run `lean/proven/check.sh`. It needs about 5 GB of memory and a build of the model. `tests/prove.rs` fails when a file of the proof changes without a new `checks.json`.
- `.shi` rules cannot yet say `and`, `or` or a number test. The sentences can.
