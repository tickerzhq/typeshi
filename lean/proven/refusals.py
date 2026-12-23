# SPDX-License-Identifier: Apache-2.0
"""Break one certificate in five ways and keep what Lean says to each. A long answer is cut in
the middle and says so.

    python3 lean/proven/refusals.py        writes lean/proven/refusals.json

Needs `sh lean/proven/build.sh` first. The unbroken certificate goes through the same steps as a control.
"""

import datetime
import json
import pathlib
import re
import subprocess

here = pathlib.Path(__file__).resolve().parent
out = here / "out"
out.mkdir(exist_ok=True)
DAY = "2026-10-06"
SENTENCE = f'count rows where "filingdate" begins {DAY}'
ACCEPTED = "'program_answers' depends on axioms: [propext, Classical.choice, Quot.sound]"
subprocess.run([here / ".lake/build/bin/proven", "build", SENTENCE, out / "count", out / "Broken.lean"], check=True)
good = (out / "Broken.lean").read_text()


def swap(old, new):
    assert good.count(old) == 1, (old, good.count(old))
    return good.replace(old, new)


rows = re.findall(r"^  0x[0-9a-f]+", good, re.M)
row = rows[len(rows) // 2]
flipped = row[:-1] + format(int(row[-1], 16) ^ 1, "x")

breaks = [
    ("control", "Nothing is changed.", good),
    ("rule", "The rule now says October 7. The program still counts October 6.",
     swap("48, 45, 48, 54]", "48, 45, 48, 55]")),
    ("program", f"One bit of the program is flipped, in the middle of its {(out / 'count').stat().st_size:,} bytes.",
     swap(row + ",", flipped + ",")),
    ("answer", "The theorem now claims one more row than the rule counts.",
     swap("{rule.answer input}", "{rule.answer input + 1}")),
    ("limit", "The theorem now claims every file, with no limit on its size.",
     swap(" (small : input.length < 2 ^ 61)", "").replace("input made small", "input made")),
    ("hole", "The proof is replaced by a promise to prove it later.",
     swap("compiled (by decide +kernel)", "sorry")),
]

lean = (here / "lean-toolchain").read_text().strip().removeprefix("leanprover/lean4:v")
today = datetime.datetime.now(datetime.timezone.utc)
kept = []
for name, what, text in breaks:
    (out / "Broken.lean").write_text(text)
    done = subprocess.run(["lake", "env", "lean", "out/Broken.lean"], cwd=here, capture_output=True, text=True)
    said = (done.stdout + done.stderr).strip().replace("out/Broken.lean", "Certificate.lean")
    accepted = done.returncode == 0 and said == ACCEPTED
    assert accepted == (name == "control"), (name, said[:2000])
    print(f"{name}: {'accepted' if accepted else 'refused'}, exit {done.returncode}, {len(said)} characters", flush=True)
    if len(said) > 4000:
        # Lean repeats the whole program. Its first and last lines say what is wrong.
        first, last = said[:900].rsplit("\n", 1)[0], said[-900:].split("\n", 1)[1]
        said = f"{first}\n[{len(said) - len(first) - len(last):,} characters cut here, most of them the program’s bytes]\n{last}"
    kept.append({"name": name, "what": what, "accepted": accepted, "exit": done.returncode, "said": said})
(here / "refusals.json").write_text(json.dumps({"day": DAY, "sentence": SENTENCE, "lean": lean, "recorded": f"{today:%B} {today.day}, {today.year}", "breaks": kept}, indent=1, ensure_ascii=False) + "\n")
