"""Asks models on Amazon Bedrock for the thinking test and the loop. One JSON request a line in, one JSON answer a line out, in any order.

    in   {"id", "model": {"id", "usd_per_million", "extra"}, "system", "text", "sampling": {"temperature", "top_p", "max_tokens"}}
    out  {"id", "text", "finish", "tokens_in", "tokens_out", "thought", "usd"}   or   {"id", "error"}

It finds the pace AWS allows for each model by itself. It never spends past the cap (python ask.py <usd>): a call is made only if the
cost so far, plus the most every open call could cost, stays under it. The sign-in and the pacing are bench/gpu/bedrock.py's.
"""
import json, os, re, sys, threading, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

cap, lock, out_lock = float(sys.argv[1]), threading.Lock(), threading.Lock()
spent, held, dead, made_at, runtime = 0.0, 0.0, None, 0.0, None
pace = {}  # model id: seconds between two calls, and when the next may start
clean = lambda e: re.sub(r"\d{12}", "<account>", str(e))[:300]  # AWS names the account in its errors, and this log is public


def client():
    global runtime, made_at
    with lock:
        if time.time() - made_at > 2400:
            ask = urllib.request.Request(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sts.amazonaws.com",
                                         headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
            token = json.load(urllib.request.urlopen(ask, timeout=30))["value"]
            c = boto3.client("sts", region_name="us-east-1").assume_role_with_web_identity(
                RoleArn=os.environ["AWS_LEARNER_ROLE"], RoleSessionName="tock-loop", WebIdentityToken=token)["Credentials"]
            runtime = boto3.client("bedrock-runtime", region_name="us-east-1", aws_access_key_id=c["AccessKeyId"],
                                   aws_secret_access_key=c["SecretAccessKey"], aws_session_token=c["SessionToken"],
                                   config=Config(retries={"max_attempts": 1}, read_timeout=600, max_pool_connections=100))
            made_at = time.time()
        return runtime


def wait_turn(model):
    with lock:
        p = pace.setdefault(model, {"gap": 0.6, "turn": 0.0})
        mine = max(p["turn"], time.time())
        p["turn"] = mine + p["gap"]
    time.sleep(max(0, mine - time.time()))


def ask(q):
    global spent, held, dead
    m, s = q["model"], q["sampling"]
    price_in, price_out = m["usd_per_million"]
    most = (len(q["system"] + q["text"]) / 2 * price_in + s["max_tokens"] * price_out) / 1e6
    failed, cost = 0, 0.0
    while failed < 6:
        wait_turn(m["id"])
        with lock:
            if dead:
                return {"id": q["id"], "error": dead}
            if spent + held + most > cap:
                dead = f"the cap of {cap} USD is reached"
                return {"id": q["id"], "error": dead}
            held += most
        try:
            r = client().converse(modelId=m["id"], system=[{"text": q["system"]}], messages=[{"role": "user", "content": [{"text": q["text"]}]}],
                                  inferenceConfig={"temperature": s["temperature"], "topP": s["top_p"], "maxTokens": s["max_tokens"]},
                                  **({"additionalModelRequestFields": m["extra"]} if m.get("extra") else {}))
        except ClientError as e:
            code = e.response["Error"]["Code"]
            with lock:
                held -= most
                if code == "ThrottlingException":  # refused, so not billed
                    pace[m["id"]]["gap"] = min(8.0, pace[m["id"]]["gap"] * 1.1)
                    continue
                failed += 1
                print(code, file=sys.stderr, flush=True)
                if code not in ("ServiceUnavailableException", "ModelNotReadyException"):
                    spent, cost = spent + most, cost + most
                    if code == "ValidationException":  # this one request is wrong: asking again cannot help, and the others go on
                        return {"id": q["id"], "error": f"{code}: {clean(e)}", "usd": cost}
                    if code in ("AccessDeniedException", "ResourceNotFoundException"):
                        dead = f"{code}: {clean(e)}"
        except (BotoCoreError, OSError) as e:
            failed += 1
            with lock:
                held, spent, cost = held - most, spent + most, cost + most
            print(clean(e), file=sys.stderr, flush=True)
        else:
            u, parts = r["usage"], r["output"]["message"]["content"]
            usd = (u["inputTokens"] * price_in + u["outputTokens"] * price_out) / 1e6
            with lock:
                pace[m["id"]]["gap"] = max(0.1, pace[m["id"]]["gap"] * 0.98)
                held, spent = held - most, spent + usd
            return {"id": q["id"], "text": "".join(b.get("text", "") for b in parts), "finish": "length" if r["stopReason"] == "max_tokens" else r["stopReason"],
                    "tokens_in": u["inputTokens"], "tokens_out": u["outputTokens"], "usd": cost + usd,
                    "thought": sum(len(b.get("reasoningContent", {}).get("reasoningText", {}).get("text", "")) for b in parts)}
        time.sleep(min(60, 2 ** failed))
    return {"id": q["id"], "error": "the call failed six times"}


def answer(line):
    try:
        r = ask(json.loads(line))
    except Exception as e:  # a fault here must reach the caller as an answer, or it would wait for ever
        r = {"id": json.loads(line)["id"], "error": clean(repr(e))}
    with out_lock:
        sys.stdout.write(json.dumps(r) + "\n")
        sys.stdout.flush()


try:
    client()
except (BotoCoreError, ClientError, OSError) as e:
    raise SystemExit(f"AWS did not open the role: {clean(e)}")
with ThreadPoolExecutor(96) as pool:
    for line in sys.stdin:
        pool.submit(answer, line)
print(f"{spent:.4f} USD of {cap}", file=sys.stderr)
