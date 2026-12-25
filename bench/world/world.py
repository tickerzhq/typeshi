"""The first world: AIs from three companies grow a language out of meaningless marks and hand it to strangers.

    python world.py <out folder>          one lineage, on Amazon Bedrock
    python world.py <out folder> mock     the same with stand-ins that call nothing

Nothing in the language is a word. A meaning is something done to a list of numbers, and it is only ever shown as lists before
and after. A book is messages beside what they mean. It is judged by strangers: one fresh AI reads the book and writes messages
for meanings that are not in it, a fresh AI from another company reads the same book and those messages, and has to carry them
out on lists it has not seen. Books that strangers use best live on. The rest die. A child book is written by an AI from another
company that saw only part of its parent, so what is hard to pick up is lost on the way.
"""
import itertools, json, os, random, re, sys, threading, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

out, mock = sys.argv[1], sys.argv[2:] == ["mock"]
C = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "world.json"), encoding="utf-8"))
MODELS, GLYPHS = {m["name"]: m for m in C["models"]}, C["glyphs"]
rng = random.Random(C["seed"])
OPS = {
    "reverse": lambda x: x[::-1], "sort": sorted, "double": lambda x: [2 * v for v in x], "add one": lambda x: [v + 1 for v in x],
    "flip signs": lambda x: [-v for v in x], "drop the first": lambda x: x[1:], "keep evens": lambda x: [v for v in x if v % 2 == 0],
    "keep positives": lambda x: [v for v in x if v > 0], "drop repeats": lambda x: list(dict.fromkeys(x)), "add up": lambda x: [sum(x)],
}


def do(meaning, x):
    for op in meaning:
        x = OPS[op](x)
    return list(x)


# ---- the companies' models, under one spending cap ----
lock, spent, held, calls, dead, made_at, runtime = threading.Lock(), 0.0, 0.0, 0, None, 0.0, None
clean = lambda e: re.sub(r"\d{12}", "<account>", str(e))[:300]  # AWS names the account in its errors, and this log is public


def client():
    global runtime, made_at
    import boto3
    from botocore.config import Config
    with lock:
        if time.time() - made_at > 2400:
            ask = urllib.request.Request(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sts.amazonaws.com",
                                         headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
            token = json.load(urllib.request.urlopen(ask, timeout=30))["value"]
            k = boto3.client("sts", region_name="us-east-1").assume_role_with_web_identity(
                RoleArn=os.environ["AWS_LEARNER_ROLE"], RoleSessionName="tock-world", WebIdentityToken=token)["Credentials"]
            runtime = boto3.client("bedrock-runtime", region_name="us-east-1", aws_access_key_id=k["AccessKeyId"], aws_secret_access_key=k["SecretAccessKey"],
                                   aws_session_token=k["SessionToken"], config=Config(retries={"max_attempts": 1}, read_timeout=300, max_pool_connections=32))
            made_at = time.time()
        return runtime


def ask(who, prompt):
    """One fresh mind, one answer. An empty answer if it fails: silence is a failure to be understood, not an error."""
    global spent, held, calls, dead
    if mock:
        return MOCK(who, prompt)
    m = MODELS[who]
    a, b = m["usd_per_million"]
    most = (len(prompt) * a + C["max_tokens"] * b) / 1e6
    failed, wait = 0, 1.0
    while failed < 4:
        with lock:
            if dead or spent + held + most > C["cap"]:
                dead = dead or f"the cap of {C['cap']} USD is reached"
                return ""
            held += most
        try:
            r = client().converse(modelId=m["id"], messages=[{"role": "user", "content": [{"text": prompt}]}],
                                  inferenceConfig={"temperature": 0.8, "maxTokens": C["max_tokens"]},
                                  **({"additionalModelRequestFields": m["extra"]} if m.get("extra") else {}))
        except Exception as e:  # noqa: BLE001  every kind is counted, and the kinds that cannot get better stop the world
            code = getattr(e, "response", {}).get("Error", {}).get("Code", type(e).__name__)
            with lock:
                held -= most
                if code != "ThrottlingException":
                    failed, spent = failed + 1, spent + (0 if "Access" in code or "Identity" in code else most)
                    print(code, clean(e), flush=True)
                    if code in ("AccessDenied", "AccessDeniedException", "ValidationException", "InvalidIdentityToken"):
                        dead = f"{code}: {clean(e)}"
            time.sleep(wait * (0.5 + random.random()))
            wait = min(30, wait * 1.6)
            continue
        u = r["usage"]
        with lock:
            held, calls, spent = held - most, calls + 1, spent + (u["inputTokens"] * a + u["outputTokens"] * b) / 1e6
        return "".join(x.get("text", "") for x in r["output"]["message"]["content"])
    return ""


# ---- what one mind is told ----
def lists(n, r):
    return [[r.randint(-6, 9) for _ in range(r.randint(3, 6))] for _ in range(n)]


def shown(meaning, r, n=4):
    return "\n".join(f"  {json.dumps(x)} -> {json.dumps(do(meaning, x))}" for x in lists(n, r))


def answer(text, n):
    """The last JSON object in an answer, as numbered items."""
    for m in reversed(list(re.finditer(r"\{", text))):
        try:
            o = json.JSONDecoder().raw_decode(text[m.start():])[0]
        except ValueError:
            continue
        if isinstance(o, dict) and any(str(i) in o for i in range(1, n + 1)):
            return {i: o.get(str(i)) for i in range(1, n + 1)}
    return {}


said = lambda s: "".join(s.split()) if isinstance(s, str) and 0 < len("".join(s.split())) <= C["longest"] and all(c in GLYPHS for c in "".join(s.split())) else None
page = lambda book, seed: "\n\n".join(f"{msg}\n{shown(m, random.Random(f'{seed}{m}'))}" for m, msg in book)
MARKS = f"The only marks are {' '.join(GLYPHS)}. A message is 1 to {C['longest']} marks and nothing else: no letters, digits, spaces or words."


def write(who, book, meanings, seed):
    """Messages for `meanings`, by a mind that knows the language only from `book` (or nothing at all)."""
    learn = f"Below is a language made of marks. Nobody will explain it. Each entry is a message, then what it does to some lists.\n\n{page(book, seed)}\n\nNow you write in this language. Work out what the marks mean and how they combine, and stay with that. If something has no mark yet, give it one." if book else \
        "Invent a language made of marks. Strangers will read your messages beside examples of what they do, with no explanation, and will then have to write and read NEW messages for things you never showed. So let the parts of a message stand for the parts of what it does, always in the same way."
    ask_for = "\n\n".join(f"({i}) a message that does this to a list:\n{shown(m, random.Random(f'{seed}w{m}'))}" for i, m in enumerate(meanings, 1))
    got = answer(ask(who, f"{learn}\n\n{MARKS}\n\n{ask_for}\n\nEnd with one JSON object from each number to its message, like {{\"1\": \"{GLYPHS[0]}{GLYPHS[1]}\"}}."), len(meanings))
    return [said(got.get(i)) for i in range(1, len(meanings) + 1)]


def carry_out(who, book, messages, tests, seed, plain=False):
    """What a mind that knows only `book` gives for each message on lists it has not seen. True where every list is right."""
    asked = [i for i, m in enumerate(messages) if m]
    if not asked:
        return [False] * len(messages)
    learn = "Each numbered item is something to do to lists." if plain else f"Below is a language made of marks. Nobody will explain it. Each entry is a message, then what it does to some lists.\n\n{page(book, seed)}\n\nWork out what the marks mean and how they combine. The messages below are new, in the same language."
    items = "\n".join(f"({n}) {messages[i]}   lists: {json.dumps(tests[i][0])}" for n, i in enumerate(asked, 1))
    got = answer(ask(who, f"{learn} Carry out each one on its lists.\n\n{items}\n\nEnd with one JSON object from each number to its results, one list for each list given, like {{\"1\": [[1, 2], [3]]}}."), len(asked))
    ok = [False] * len(messages)
    for n, i in enumerate(asked, 1):
        ok[i] = got.get(n) == tests[i][1]
    return ok


def tests_for(meanings, seed):
    r = random.Random(f"tests{seed}")
    return [(xs := lists(2, r), [do(m, x) for x in xs]) for m in meanings]


PAIRS = list(itertools.permutations(MODELS, 2))


def strangers(pool, book, meanings, seed, scrambled=False):
    """Every company writes and every other company reads. Returns, per meaning, how many of the pairs understood each other."""
    if scrambled:  # the same marks and the same meanings, joined up wrongly
        msgs = [m for _, m in book]
        random.Random(f"s{seed}").shuffle(msgs)
        book = [(k, m) for (k, _), m in zip(book, msgs)]
    wrote = dict(zip(MODELS, pool.map(lambda w: write(w, book, meanings, f"{seed}{w}"), MODELS)))
    tests = tests_for(meanings, seed)
    oks = list(pool.map(lambda p: carry_out(p[1], book, wrote[p[0]], tests, f"{seed}{p}"), PAIRS))
    return [sum(o[i] for o in oks) for i in range(len(meanings))], wrote


# ---- the world ----
ONES = [(a,) for a in OPS]
TWOS = [p for p in itertools.permutations(OPS, 2) if any(do(p, x) != do((q,), x) for q in OPS for x in lists(3, random.Random(1)))]
rng.shuffle(TWOS)
EXAM, POOL = TWOS[:C["exam"]], TWOS[C["exam"]:]  # no book, message or choice ever uses an exam meaning before the exam


def new_book(who, parent=None, keep=0):
    known = rng.sample(parent, min(keep, len(parent))) if parent else []
    meanings = ONES + rng.sample(POOL, C["book"] - len(ONES))
    rng.shuffle(meanings)
    return who, known, meanings


def rate(rows):
    return round(100 * sum(rows) / (len(rows) * len(PAIRS)), 1)


def main():
    os.makedirs(out, exist_ok=True)
    log = {"world": C["world"], "rounds": []}
    save = lambda: json.dump({**log, "usd": round(spent, 4), "calls": calls, "stopped": dead}, open(os.path.join(out, "world.json"), "w"), ensure_ascii=False, indent=1)
    with ThreadPoolExecutor(C["at_once"]) as outer, ThreadPoolExecutor(C["at_once"]) as pool:
        # Can these minds do the exercise at all? The same exam said in plain English, read by each company.
        tests = tests_for(EXAM, "plain")
        plain = list(pool.map(lambda w: carry_out(w, [], [", then ".join(m) for m in EXAM], tests, "plain", plain=True), MODELS))
        log["plain_english"] = {w: sum(p) for w, p in zip(MODELS, plain)} | {"of": len(EXAM)}
        print("in plain English:", log["plain_english"], flush=True)

        def born(job):
            n, (who, known, meanings), parent = job
            msgs = write(who, known, meanings, f"born{n}")
            return {"id": n, "by": who, "parent": parent, "book": [(m, s) for m, s in zip(meanings, msgs) if s], "scores": []}

        ids = itertools.count(1)
        living = list(outer.map(born, [(next(ids), new_book(w), None) for w in list(MODELS) * C["founders_each"]]))
        first = None
        for g in range(1, C["rounds"] + 1):
            meanings = rng.sample(POOL, C["asked"])

            def judge(b):
                fresh = [m for m in meanings if m not in [k for k, _ in b["book"]]]
                return strangers(pool, b["book"], fresh, f"r{g}b{b['id']}")[0] if len(b["book"]) >= C["book"] // 2 and fresh else [0]

            for b, s in zip(living, outer.map(judge, living)):
                b["scores"].append(rate(s))
            if dead:
                break
            living.sort(key=lambda b: -sum(b["scores"]) / len(b["scores"]))
            first = first or living[0]
            best = living[0]
            log["rounds"].append({"round": g, "books": [{k: b[k] for k in ("id", "by", "parent", "scores")} for b in living], "best": {"id": best["id"], "by": best["by"], "book": [["+".join(m), s] for m, s in best["book"]]}})
            print(f"round {g}: " + ", ".join(f"#{b['id']} {b['by']} {b['scores'][-1]}%" for b in living) + f", {spent:.3f} USD", flush=True)
            save()
            if g == C["rounds"]:
                break
            living = living[:C["survive"]]
            children = []
            for b in list(living):
                who = rng.choice([w for w in MODELS if w != b["by"]])
                children.append((next(ids), new_book(who, b["book"], C["seen_by_child"]), b["id"]))
            living += list(outer.map(born, children))
        if not dead:
            # The exam: meanings nothing in this world has touched. The first best book against the last, and the last one scrambled.
            last, arms = living[0], {}
            for name, book, scr in (("first", first["book"], False), ("last", last["book"], False), ("last, scrambled", last["book"], True)):
                rows = [strangers(pool, book, EXAM, f"exam{k}{name}", scr) for k in range(C["exam_times"])]
                arms[name] = [sum(r[0][i] for r in rows) for i in range(len(EXAM))]
                print(f"exam, {name}: {round(100 * sum(arms[name]) / (len(EXAM) * len(PAIRS) * C['exam_times']), 1)}%", flush=True)
                if name == "last":
                    log["examples"] = [{"meaning": "+".join(m), **{w: rows[0][1][w][i] for w in MODELS}} for i, m in enumerate(EXAM)]
            log["exam"] = {"meanings": ["+".join(m) for m in EXAM], "each_of": len(PAIRS) * C["exam_times"], "first_book": first["id"], "last_book": last["id"], "understood": arms}
    save()
    print(f"{calls} calls, {spent:.4f} USD of {C['cap']}")
    if dead:
        raise SystemExit(dead)


# A stand-in that knows one true mark for each thing done, so the world's own bookkeeping can be tested without a model.
def MOCK(who, prompt):
    names = list(OPS)
    if "Carry out" in prompt:
        o = {}
        for n, msg, ls in re.findall(r"^\((\d+)\) (.+?)   lists: (.+)$", prompt, re.M):
            ops = [names[GLYPHS.index(c)] for c in msg if c in GLYPHS and GLYPHS.index(c) < len(names)] if msg[0] in GLYPHS else msg.split(", then ")
            o[n] = [do(ops, x) for x in json.loads(ls)]
        return json.dumps(o)
    o = {}
    for part in re.split(r"\n\n(?=\(\d+\) a message)", prompt)[1:]:
        n = re.match(r"\((\d+)\)", part)[1]
        io = [(json.loads(a), json.loads(b)) for a, b in re.findall(r"^  (\[.*?\]) -> (\[.*?\])$", part, re.M)]
        fits = [m for m in ONES + list(itertools.permutations(OPS, 2)) if all(do(m, a) == b for a, b in io)]
        o[n] = "".join(GLYPHS[names.index(x)] for x in fits[0]) if fits else GLYPHS[-1]
    return "I think so. " + json.dumps(o, ensure_ascii=False)


if __name__ == "__main__":
    main()
