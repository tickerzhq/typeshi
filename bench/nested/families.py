"""Asks models on Amazon Bedrock the questions in a file, once each. Sign-in and pacing are those of bench/gpu's Bedrock runner.

    python families.py <jobs.json> <answers.jsonl>

No call starts unless the cost so far, plus the most every open call could cost, stays under the cap. A question already answered in
the file is not asked again. A call that fails six times is written down as an error, never as an answer.
"""
import json, os, re, sys, threading, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

plan, path = json.load(open(sys.argv[1], encoding="utf-8")), sys.argv[2]
cap, models = plan["cap_usd"], {m["name"]: m for m in plan["models"]}
lock, spent, held, dead, made_at, runtime = threading.RLock(), 0.0, 0.0, None, 0.0, None
pace = {n: {"gap": 1.0, "turn": 0.0} for n in models}
clean = lambda e: re.sub(r"\d{12}", "<account>", str(e))[:300]  # AWS names the account in its errors, and this log is public


def client():
    global runtime, made_at
    with lock:
        if time.time() - made_at > 2400:
            ask = urllib.request.Request(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sts.amazonaws.com",
                                         headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
            token = json.load(urllib.request.urlopen(ask, timeout=30))["value"]
            k = boto3.client("sts", region_name="us-east-1").assume_role_with_web_identity(
                RoleArn=os.environ["AWS_LEARNER_ROLE"], RoleSessionName="tock-nested", WebIdentityToken=token)["Credentials"]
            runtime = boto3.client("bedrock-runtime", region_name="us-east-1", aws_access_key_id=k["AccessKeyId"], aws_secret_access_key=k["SecretAccessKey"],
                                   aws_session_token=k["SessionToken"], config=Config(retries={"max_attempts": 1}, read_timeout=1800, tcp_keepalive=True, max_pool_connections=64))
            made_at = time.time()
        return runtime


def ask(q):
    global spent, held, dead
    m, p = models[q["model"]], pace[q["model"]]
    a, b = m["usd_per_million"]
    text = plan["prompts"][q["prompt"]]
    most, failed = (len(text.encode()) * a + m["max_tokens"] * b) / 1e6, 0  # a token is at least a byte
    while failed < 6:
        with lock:
            turn = max(p["turn"], time.time())
            p["turn"] = turn + p["gap"]
        time.sleep(max(0, turn - time.time()))
        with lock:
            if dead or spent + held + most > cap:
                return {**q, "error": dead or f"the cap of {cap} USD is reached"}
            held += most
        try:
            r = client().converse(modelId=m["id"], messages=[{"role": "user", "content": [{"text": text}]}],
                                  inferenceConfig={"temperature": plan["temperature"], "maxTokens": m["max_tokens"]},
                                  **({"additionalModelRequestFields": m["extra"]} if m.get("extra") else {}))
        except (ClientError, BotoCoreError, OSError) as e:
            code = e.response["Error"]["Code"] if isinstance(e, ClientError) else type(e).__name__
            with lock:
                held -= most
                if code == "ThrottlingException":  # refused, so not billed
                    p["gap"] = min(20.0, p["gap"] * 1.15)
                    continue
                failed, spent = failed + 1, spent + (most if not isinstance(e, ClientError) else 0)
                print(q["model"], code, clean(e), flush=True)
                if code in ("AccessDeniedException", "ResourceNotFoundException"):
                    dead = f"{code}: {clean(e)}"
                if code == "ValidationException":
                    return {**q, "error": f"{code}: {clean(e)}"}
            time.sleep(min(60, 2 ** failed))
            continue
        u, parts = r["usage"], r["output"]["message"]["content"]
        with lock:
            p["gap"] = max(0.2, p["gap"] * 0.97)
            held, spent = held - most, spent + (u["inputTokens"] * a + u["outputTokens"] * b) / 1e6
        return {**q, "text": "".join(x.get("text", "") for x in parts), "finish": r["stopReason"], "tokens_in": u["inputTokens"], "tokens_out": u["outputTokens"]}
    return {**q, "error": "the call failed six times"}


key = lambda q: (q["model"], q["prompt"], q["learner"])
done = {key(r) for r in map(json.loads, open(path, encoding="utf-8")) if "text" in r} if os.path.exists(path) else set()
todo = [q for q in plan["jobs"] if key(q) not in done]
client()  # a sign-in that fails ends the run here
with open(path, "a", encoding="utf-8") as f, ThreadPoolExecutor(48) as pool:
    def one(q):
        try:
            r = ask(q)
        except Exception as e:  # noqa: BLE001  a fault is written down as one, so the run cannot look finished
            r = {**q, "error": clean(repr(e))}
        with lock:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
            f.flush()
            print(q["model"], q["prompt"], q["learner"], r.get("finish") or r["error"], r.get("tokens_out", ""), f"{spent:.3f} USD", flush=True)
        return "text" in r
    ok = sum(pool.map(one, todo))
print(f"{ok} of {len(todo)} answered, {spent:.4f} USD of {cap}")
sys.exit(ok < len(todo))
