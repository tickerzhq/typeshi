# Checking the last answer

Run from this directory with Python 3.11 or newer and NumPy. The committed prompts and responses suffice for offline rescoring.

    python Tests.py
    python score.py > /tmp/early.json
    python future.py > /tmp/later.json
    python -c 'import json; print(json.dumps(json.load(open("/tmp/early.json"))+json.load(open("/tmp/later.json")),separators=(",",":")))' | cmp - ../public/inheritance.json
    lean Bounds.lean

Lean 4.36.0 checks the adjacent witness and one split invariant. It does not verify Python or certify model outputs. Tests.py exhausts the integer pairs for galloping and one weighted configuration. The site test independently reconstructs intervals for every trace. The normalized weight on move d is proportional to (1+abs(d))^-2. Add one unit per prior observed move before splitting. In the later test train counts stay frozen. The tree optimizer pays computation and memory upfront for each starting value. A fixed tree assumes zero training counts. The median methods have depth nine and the optimized trees depth ten. See [distributional search](https://arxiv.org/abs/2411.16030) for related research. These are controls built here, not a replication of that paper.

To refresh sources separately run python sources.py > /tmp/new.json and diff against observations.json. Meeting inputs use IANA rules distributed by PyPI tzdata for the instant at noon UTC. We hold that offset fixed for each scenario. Budget inputs are [ECB reference rates](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip), local units per EUR, first available date per month. The ECB does not endorse these illustrative calculations. No fees or executable prices. January 2025 and the first zone release initialize state. Later months test the same currencies. We designed the follow-up after seeing earlier results.

To repeat generation in a scratch copy, start llama.cpp b6500 llama-server locally with -t 2 -tb 2 -c 2048 -np 1 and Q4_K_M Instruct GGUFs for Qwen2.5 0.5B on port 8731 and SmolLM2 360M on 8732. Run python replay.py. This overwrites the response logs. Variants and hardware can change output. The model sees the formula. Search itself sees only threshold comparisons. A model guess starts the same exponential search as an old answer. A correct guess still requires checks. No financial advice or production service calls.
