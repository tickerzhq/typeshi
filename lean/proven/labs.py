# SPDX-License-Identifier: Apache-2.0
"""Write what the Labs page shows: the 31 programs of October 2026, the rows and Lean's recorded words.

    python3 lean/proven/labs.py            writes labs/public/proven.json

The programs differ in a few bytes, so the file holds the first one and what changes in the others.
Each is checked against the hash in counts.tsv, which `sh check.sh all` wrote.
"""

import base64
import hashlib
import json
import pathlib
import subprocess

here = pathlib.Path(__file__).resolve().parent
root = here.parent.parent
(here / "out").mkdir(exist_ok=True)
published = {d["period"]: d["value"] for d in json.loads((root / "site/public/recount/perm.json").read_text())["reported"]}
first, days = None, []
for line in (here / "counts.tsv").read_text().splitlines():
    name, file, sentence, _, sha, certificate, printed = line.split("\t")
    if file != "files/october.csv":
        continue
    subprocess.run([here / ".lake/build/bin/proven", "build", sentence, here / "out/day", here / "out/Day.lean"], check=True)
    program = (here / "out/day").read_bytes()
    assert hashlib.sha256(program).hexdigest() == sha, name
    first = first or program
    assert len(program) == len(first)
    changes = [[i, b] for i, (a, b) in enumerate(zip(first, program)) if a != b]
    days.append({"day": name, "sentence": sentence, "sha256": sha, "certificate": certificate, "printed": int(printed),
                 "published": published[name], "changes": changes})
data = {
    "days": days,
    "program": base64.b64encode(first).decode(),
    "rows": (here / "files/october.csv").read_text(),
    "tests": json.loads((here / "differential.json").read_text())["agreed"],
    "refusals": json.loads((here / "refusals.json").read_text()),
}
(root / "labs/public/proven.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
