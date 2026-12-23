# SPDX-License-Identifier: Apache-2.0
"""Compare the proven program with typeshi's own counter on many made-up files.

The theorem ties the program to the Lean rule. It says nothing about whether the Lean rule means what
typeshi means, so this is a test and not a proof. For days it asks three: the program, run on this
machine's processor, the Lean meaning, and `typeshi count`. typeshi has no words yet for numbers, `and`
and `or`, so for those the third is the short reader below, written from the documentation alone.

    python3 lean/proven/differential.py TYPESHI [FILES_PER_RULE] [SEED]
"""

import json
import os
import pathlib
import random
import subprocess
import sys
import tempfile
from decimal import Decimal

here = pathlib.Path(__file__).resolve().parent
tool = here / ".lake/build/bin/proven"
typeshi = pathlib.Path(sys.argv[1]).resolve()
per_rule = int(sys.argv[2]) if len(sys.argv) > 2 else 60
seed = int(sys.argv[3]) if len(sys.argv) > 3 else 20261223
rng = random.Random(seed)

SHI = (here / "../../site/fixtures/lean/perm.shi").read_text()
SPACES = " \t\r\v\f"
DAYS = ["2026-12-05", "2026-12-06", "2026-12-07"]


def day_cell():
    day = rng.choice(DAYS)
    return rng.choice([
        day, day + "T00:00:00.000", " " + day, day + "  ", "\t" + day, day[:9], day + "0", "x" + day,
        "", day.replace("-", "/"), "2026-13-01", '"' + day + '"', '"' + day + ',x"', '""' + day,
        '"' + day[:5] + '"' + day[5:], day[:4] + '""' + day[4:],
    ])


def number_cell():
    n = rng.choice(["0", "5", "6", "7", "10", "59", "60", "100", "007", "99999999999999999999999999", str(rng.randrange(200))])
    d = rng.choice(["", ".", ".0", ".5", ".95", ".99", ".999999", ".05", f".{rng.randrange(1000)}"])
    return rng.choice(["", " ", "\t"]) + rng.choice(["", "", "", "", "", "", "-", "+", "."]) + n + d + rng.choice(
        ["", "", "", " ", "\r", "e1", "x", " 1", ".", " .", '""'])


def quoted(cell):
    return '"' + cell.replace('"', '""') + '"' if rng.random() < 0.25 else cell


def table(columns, cells):
    names = [rng.choice([c, c.upper(), " " + c, c + " ", '"' + c + '"', c.title()]) for c in columns]
    if rng.random() < 0.04:
        names[rng.randrange(len(names))] = "other"
    order = list(range(len(columns)))
    extra = rng.randrange(3)
    rng.shuffle(order)
    head = [names[i] for i in order] + ["extra"] * extra
    if rng.random() < 0.1:
        head.append(columns[0])
    rows = [",".join(head)]
    for _ in range(rng.choice([0, 1, 2, 5, 12, 30])):
        kind = rng.random()
        if kind < 0.06:
            rows.append("")
        elif kind < 0.1:
            rows.append(rng.choice([" ", ",", ",,,", '"', '""']))
        else:
            row = [quoted(cells[i]()) for i in order] + ["z"] * extra
            rows.append(",".join(row[: rng.randrange(1, len(row) + 1)] if rng.random() < 0.08 else row))
    end = rng.choice(["\n", "\n", "\n", "\r\n"])
    return (end.join(rows) + rng.choice([end, "", end + end])).encode()


def fields(line):
    """The cells of one line, as docs/rules.md gives them."""
    out, cell, inside, i = [], "", False, 0
    while i < len(line):
        c = line[i]
        if c == '"':
            if inside and line[i + 1 : i + 2] == '"':
                cell += '"'
                i += 1
            else:
                inside = not inside
        elif c == "," and not inside:
            out.append(cell)
            cell = ""
        else:
            cell += c
        i += 1
    return [c.strip(SPACES + "\n") for c in out + [cell]]


def plain(cell):
    whole, dot, part = cell.partition(".")
    ok = (whole + part) != "" and all(c in "0123456789" for c in whole + part)
    return Decimal((whole or "0") + "." + (part or "0")) if ok else None


def reference(test, file):
    head, *rows = file.decode().split("\n")
    head = [c.lower() for c in fields(head)]

    def place(name):
        return head.index(name) if name in head else None

    def holds(t, row):
        if t[0] == "and":
            return holds(t[1], row) and holds(t[2], row)
        if t[0] == "or":
            return holds(t[1], row) or holds(t[2], row)
        i = place(t[1])
        cell = row[i] if i < len(row) else ""
        if t[0] == "begins":
            return i < len(row) and cell.startswith(t[2])
        n = plain(cell)
        return n is not None and n >= Decimal(t[2])

    def names(t):
        return names(t[1]) + names(t[2]) if t[0] in ("and", "or") else [t[1]]

    if any(place(n) is None for n in names(test)):
        return -1
    return sum(holds(test, fields(row)) for row in rows)


def said(t):
    if t[0] in ("and", "or"):
        return f"{said(t[1])} {t[0]} {said(t[2])}"
    return f"{t[1]} begins {t[2]}" if t[0] == "begins" else f"{t[1]} at least {t[2]}"


def lean(sentence, files):
    out = subprocess.run([tool, "batch"], input="".join(f"{sentence}\t{f.hex()}\n" for f in files), text=True,
                         capture_output=True, check=True).stdout
    return [int(x) for x in out.split()]


def build(sentence, folder):
    program = folder / "count"
    subprocess.run([tool, "build", sentence, program, folder / "C.lean"], check=True)
    # Linux refuses to read a folder: no count, and status 1.
    unreadable = os.open(folder, os.O_RDONLY)
    failed = subprocess.run([program], stdin=unreadable, capture_output=True, timeout=10)
    os.close(unreadable)
    assert (failed.returncode, failed.stdout) == (1, b""), (sentence, failed)
    return program


def run(program, file):
    done = subprocess.run([program], input=file, capture_output=True, check=True)
    assert done.stderr == b"", done.stderr
    return int(done.stdout)


def main():
    totals = {"days": 0, "limits": 0, "questions": 0, "numbers": 0}
    nonzero = refused = 0
    kept = []
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        # Days: the program, the meaning and typeshi.
        for limit in (None, 6):
            shi = tmp / "rule.shi"
            shi.write_text(SHI if limit is None else SHI.replace("period day", f"row_limit {limit};\n        period day"))
            for day in DAYS:
                tail = "" if limit is None else f" refuse {limit} rows"
                sentence = f'count rows where "filingdate" begins {day}{tail}'
                program = build(sentence, tmp)
                files = [table(["filingdate", "note"], [day_cell, day_cell]) for _ in range(per_rule)]
                for file, meant in zip(files, lean(sentence, files)):
                    (tmp / "data.csv").write_bytes(file)
                    done = subprocess.run([typeshi, "count", shi, tmp / "data.csv", "--today", "2026-12-20"],
                                          text=True, capture_output=True)
                    if done.returncode == 0:
                        expected = int(dict(line.split() for line in done.stdout.splitlines()).get(day, 0))
                    elif "source_row_limit_reached" in done.stderr:
                        expected = -2
                    else:
                        assert "changed its shape" in done.stderr, done.stderr
                        expected = -1
                    printed = run(program, file)
                    assert printed == meant == expected, (sentence, file, printed, meant, expected)
                    totals["days" if limit is None else "limits"] += 1
                    nonzero += printed > 0
                    refused += printed < 0
                    if len(kept) < 400 and rng.random() < 0.3:
                        kept.append({"day": day, "limit": limit, "file": file.decode(), "printed": printed})
        # Questions: does the count reach n.
        for n in (1, 3):
            sentence = f"at least {n} rows where filingdate begins 2026-12-07"
            program = build(sentence, tmp)
            files = [table(["filingdate"], [day_cell]) for _ in range(per_rule)]
            for file, meant in zip(files, lean(sentence, files)):
                count = reference(("begins", "filingdate", "2026-12-07"), file)
                expected = count if count < 0 else int(count >= n)
                printed = run(program, file)
                assert printed == meant == expected, (sentence, file, printed, meant, expected)
                totals["questions"] += 1
        # Numbers, and, or: the program, the meaning and the reader above.
        def leaf():
            if rng.random() < 0.35:
                return ("begins", "time", rng.choice(["2026-12", "2026-12-07", "x"]))
            return ("at least", rng.choice(["mag", "depth"]), rng.choice(["6.0", "6", "0.5", "100", "7.95", "0", "59.999"]))

        for _ in range(16):
            test = leaf()
            for _ in range(rng.randrange(3)):
                test = (rng.choice(["and", "or"]), leaf(), test)
            # `and` binds tighter, so a sentence can not say (a or b) under an `and`.
            if test[0] == "and" and test[2][0] == "or":
                test = ("or", *test[1:])
            sentence = f"count rows where {said(test)}"
            program = build(sentence, tmp)
            files = [table(["time", "mag", "depth"], [day_cell, number_cell, number_cell]) for _ in range(per_rule)]
            for file, meant in zip(files, lean(sentence, files)):
                expected = reference(test, file)
                printed = run(program, file)
                assert printed == meant == expected, (sentence, file, printed, meant, expected)
                totals["numbers"] += 1
                nonzero += printed > 0
                refused += printed < 0
    result = json.dumps({"seed": seed, "files_per_rule": per_rule, "agreed": totals, "above_zero": nonzero, "refused": refused})
    print(result)
    (here / "differential.json").write_text(result + "\n")
    (here / "cases.json").write_text(json.dumps(kept, indent=1) + "\n")


main()
