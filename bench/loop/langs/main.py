import json, sys, time
rows, reps = json.load(open(sys.argv[1])), int(sys.argv[2])
def once(i):
    try: return {"ok": solve(json.loads(i))}
    except BaseException as e: return {"err": repr(e)[:160]}
space = {"__name__": "prog"}
exec(compile(open("prog.py").read(), "prog.py", "exec"), space)
solve = space["solve"]
raw = [json.dumps(r) for r in rows]; out = [once(i) for i in raw]; ns = 0
for _ in range(reps):
    xs = [json.loads(i) for i in raw]; t = time.perf_counter_ns()
    for x in xs: solve(x)
    ns += time.perf_counter_ns() - t
def safe(o):
    try: return json.dumps(o, allow_nan=False)
    except (TypeError, ValueError) as e: return json.dumps({"err": repr(e)[:160]})
open("out.json", "w").write('{"ns":%d,"rows":[%s]}' % (ns, ",".join(safe(o) for o in out)))
