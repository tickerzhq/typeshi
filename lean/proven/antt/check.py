# SPDX-License-Identifier: Apache-2.0
"""A second opinion from another proof checker, AnTT, on the 31 counts of October 2026.

    python3 lean/proven/antt/check.py ANTT_PROGRAM RATTLE_FOLDER

Count.antt says what it means that lines of a file begin with some bytes, and proves that one pass over
the bytes counts them, for every file. This adds the October file and every day's printed number and has AnTT check that the pass gives that number. It shares no code with the Lean proof. It says
nothing about the Linux program, and its meaning is narrower: no columns, no quotes. The October file has
one column and no quotes, so both meanings give the same numbers there.
"""

import json
import pathlib
import subprocess
import sys
import tempfile

antt, rattle = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]).resolve()
here = pathlib.Path(__file__).resolve().parent


def term(data):
    return "".join(f"{b} ∷ " for b in data) + "[]"


def check(change):
    file = (here / "../files/october.csv").read_bytes()
    lines = [x.split("\t") for x in (here / "../counts.tsv").read_text().splitlines()]
    days = [(x[0], int(x[6])) for x in lines if x[1] == "files/october.csv"]
    days[0] = (days[0][0], days[0][1] + change)
    text = (here / "Count.antt").read_text() + f"\npub october : List ℕ\noctober = {term(file)}\n"
    for i, (day, printed) in enumerate(days, 1):
        p = term(day.encode())
        text += f"\npub day_{i} : scan ({p}) ({p}) true october ≡ {printed}\n"
        text += f"unfolding scan ended next still one_if october\nday_{i} = refl\n"
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        (tmp / "src").mkdir()
        (tmp / "src/Lib.antt").write_text(text)
        (tmp / "antt-project.json").write_text(json.dumps(
            {"name": "count", "mounts": {"std": f"{rattle}/antt/lib", "native": f"{rattle}/antt/lib/native"},
             "native-extensions": ["nat"]}))
        done = subprocess.run([antt, "check", "--no-cache", "src"], cwd=tmp, capture_output=True, text=True)
    return done.returncode, (done.stdout + done.stderr).strip()


code, said = check(0)
if code:
    sys.exit(said[:4000])
wrong, _ = check(1)
if not wrong:
    sys.exit("AnTT also accepted a wrong count, so this check says nothing")
print("ok: AnTT accepts Count.antt and the 31 printed counts, and refuses the first one plus one")
