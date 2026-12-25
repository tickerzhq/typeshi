"""Asks one model on Amazon Bedrock every prompt of a job, once per learner, and saves the raw answers as learn.py does.

    python bedrock.py job.json <out folder>

It never spends past the job's cap: a call is made only if the cost so far, plus the most every open call could cost,
stays under it. A call that fails is counted at its most. Prices are the standard list prices in bedrock.json.
"""
import gzip, json, os, re, sys, threading, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

job = json.load(open(sys.argv[1], encoding="utf-8"))
out, model, sampling, cap = sys.argv[2], job["model"], job["sampling"], job["cap"]
price_in, price_out = model["usd_per_million"]
os.makedirs(out, exist_ok=True)
lock = threading.Lock()
spent, held, dead, made_at, runtime = 0.0, 0.0, None, 0.0, None
started, turn, gap = time.time(), 0.0, 0.5  # seconds between two calls: longer after each refusal, a little shorter after each answer
throttled = 0
clean = lambda e: re.sub(r"\d{12}", "<account>", str(e))[:300]  # AWS names the account in its errors, and this log is public


def client():
    """A client on the role GitHub's own token opens. The role's hour is renewed before it ends."""
    global runtime, made_at
    with lock:
        if time.time() - made_at > 2400:
            ask = urllib.request.Request(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sts.amazonaws.com",
                                         headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
            token = json.load(urllib.request.urlopen(ask, timeout=30))["value"]
            c = boto3.client("sts", region_name="us-east-1").assume_role_with_web_identity(
                RoleArn=os.environ["AWS_LEARNER_ROLE"], RoleSessionName="typeshi-learners", WebIdentityToken=token)["Credentials"]
            runtime = boto3.client("bedrock-runtime", region_name="us-east-1", aws_access_key_id=c["AccessKeyId"],
                                   aws_secret_access_key=c["SecretAccessKey"], aws_session_token=c["SessionToken"],
                                   config=Config(retries={"max_attempts": 1}, read_timeout=300, max_pool_connections=64))
            made_at = time.time()
        return runtime


def wait_turn():
    global turn
    if dead:
        return
    with lock:
        turn = max(turn, time.time()) + gap
        mine = turn - gap
    time.sleep(max(0, mine - time.time()))


def ask(prompt, seed):
    global spent, held, dead, gap, throttled
    # At least two characters a token, so this is more than the prompt can cost.
    most = (len(job["system"] + prompt["text"]) / 2 * price_in + sampling["max_tokens"] * price_out) / 1e6
    failed = 0
    while failed < 8:
        wait_turn()
        with lock:
            if time.time() - started > job["seconds"]:
                dead = dead or "out of time, run it again for the learners left"
            if dead:
                return None
            if spent + held + most > cap:
                dead = f"the cap of {cap} USD is reached"
                return None
            held += most
        try:
            r = client().converse(modelId=model["id"], system=[{"text": job["system"]}],
                                  messages=[{"role": "user", "content": [{"text": prompt["text"]}]}],
                                  inferenceConfig={"temperature": sampling["temperature"], "topP": sampling["top_p"], "maxTokens": sampling["max_tokens"]},
                                  **({"additionalModelRequestFields": model["extra"]} if model.get("extra") else {}))
        except ClientError as e:
            code = e.response["Error"]["Code"]
            with lock:
                held -= most
                if code == "ThrottlingException":  # refused, so not billed: slow down and ask again, for as long as there is time
                    throttled, gap = throttled + 1, min(8.0, gap * 1.1)
                    continue
                failed += 1
                print(code, flush=True)
                if code not in ("ServiceUnavailableException", "ModelNotReadyException"):
                    spent += most
                    if code in ("AccessDeniedException", "ValidationException", "ResourceNotFoundException"):
                        dead = f"{code}: {clean(e)}"
        except (BotoCoreError, OSError) as e:
            failed += 1
            with lock:
                held, spent = held - most, spent + most
            print(clean(e), flush=True)
        else:
            u = r["usage"]
            with lock:
                gap = max(0.1, gap * 0.98)
                held, spent = held - most, spent + (u["inputTokens"] * price_in + u["outputTokens"] * price_out) / 1e6
            text = "".join(b.get("text", "") for b in r["output"]["message"]["content"])
            return {"prompt": prompt["id"], "seed": seed, "tokens_in": u["inputTokens"], "tokens_out": u["outputTokens"],
                    "finish": "length" if r["stopReason"] == "max_tokens" else r["stopReason"], "text": text}
        time.sleep(min(60, 2 ** failed) * (0.5 + (seed % 7) / 7))
    with lock:
        dead = dead or "a call failed eight times"
    return None


if not os.environ.get("AWS_LEARNER_ROLE"):
    raise SystemExit("AWS_LEARNER_ROLE is not set")
try:
    client()  # a sign-in that fails ends the job here, before anything is counted as spent
except (BotoCoreError, ClientError, OSError) as e:
    raise SystemExit(f"AWS did not open the role: {clean(e)}")
for at in range(0, len(job["seeds"]), job["chunk"]):
    chunk, before, t = job["seeds"][at:at + job["chunk"]], spent, time.time()
    with ThreadPoolExecutor(job["at_once"]) as pool:
        rows = list(pool.map(lambda x: ask(*x), [(p, s) for s in chunk for p in job["prompts"]]))
    whole = [s for s in chunk if sum(1 for r in rows if r and r["seed"] == s) == len(job["prompts"])]
    rows = [r for r in rows if r and r["seed"] in whole]
    if rows:
        head = {"job": job["sha"], "model": model["id"], "revision": model["revision"], "sampling": sampling, "seeds": whole, "engine": "bedrock converse",
                "device": "bedrock", "dtype": "not told", "seconds": round(time.time() - t, 1), "tokens_in": sum(r["tokens_in"] for r in rows),
                "tokens_out": sum(r["tokens_out"] for r in rows), "usd": round(spent - before, 4)}
        with gzip.GzipFile(os.path.join(out, f"{model['name']}-{whole[0]:04d}.jsonl.gz"), "wb", mtime=0) as z:
            z.write("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in [head, *rows]).encode("utf-8", "replace"))
        print(f"learners {whole[0]} to {whole[-1]}: {len(rows)} answers, {head['tokens_in']} in, {head['tokens_out']} out, {head['seconds']}s, {spent:.4f} USD so far, {throttled} refused, {gap:.2f}s apart", flush=True)
    if dead:
        break
print(f"{model['id']}: {spent:.4f} USD of {cap}, {time.time() - started:.0f}s")
if dead:
    raise SystemExit(dead)
