# Tickerz Virgil | Local release 0.1

Open **Virgil.html** in a current browser. It includes the model, data, proof exports and all styles. There are no remote scripts, analytics or network dependencies. The browser uses Web Crypto, so serve through localhost if your browser restricts local files. Download the two files for independent replay. Receipts include the scores and must be treated as private when the source is private.

## What is new here

The Revision lab calculates the entire set of possible revised outcomes under which the three-month payroll forecast strictly beats both alternatives. It lets a second agent test a correction using at most two integer bounds without rerunning any model. A tie is a loss. If two forecasts are identical a strict victory against both can be impossible. Changing a forecast, unit, target definition, comparator or loss requires a new interval. The closed form is ordinary midpoint arithmetic. No priority, general AI or speed claim is implied.

In the 380 eligible US payroll months from January 1995 through August 2026, the count of wins fell from 111 to 108 when we replaced the original targets with the December 2, 2026 snapshot. **48 wins disappeared and 45 appeared.** A three-win aggregate change concealed 93 different monthly verdicts. In May 2026 the selected forecast of 67,000 beats both 115,000 and 70,000 only up to 68,499. The original 172,000 and later 63,000 land on opposite sides.

[Source study](https://tickerz.com/research/jobs-revisions) from Philadelphia Fed monthly vintages. payroll.json is the months array from tickerzhq/tickerz at 9bf307e9babadca187bcf59b31eb8cdf9fc2b49d, src/data/research/jobs-revisions.json. The three methods use earlier-vintage original values only, with 3 and 12 month averages floored to whole jobs. Months lacking a third estimate were excluded. This is a retrospective sensitivity test on simple forecasts. Aggregate instability in another task or in a live model is unproven.

The Forecast check uses a separate Virgil snapshot from public/data/virgil-transfer.json in the same checkout. The neural adapter maps 16 hidden activations from rendered bar lengths to a classifier trained on normalized decimal digits. Seed 0 is fixed. Both input bars rasterize to the same length for BPAA and HCDRO. Both model mistakes occur on those two series. Exact inputs control the receipt and the model is advisory. Selected beats recent on 11/14 series and ties the fixed control in all 14. No independent improvement over the simple control has been shown.

## Independent use

Run these commands in this directory with Python 3.12 and Lean 4.12.0 on PATH as needed.

    python agent.py scores.csv example.json
    python agent.py scores.csv > new.json
    python agent.py scores.csv new.json --require-all
    lean Payroll.lean
    lean Snapshot.lean

The third command intentionally exits 3 for the sample. Exit 0 means a successful replay, 1 mismatch, 2 invalid data. SHA-256 covers the original CSV bytes including line endings. The checker verifies decisions against supplied data. No signature, trusted timestamp or authority check is implied. Keep a separately trusted source. Lean checks integer comparisons and the 380 embedded rows in Payroll.lean. It cannot establish that the input file, reconstruction or neural weights are authentic.

## Agent integration

Install mcp==1.29.0 in a Python environment. Configure a local stdio MCP server with the absolute path to that Python executable as command and the absolute path to server.py as its single argument. Run python integration.py to exercise the tools over a real client connection. The tools accept values without caller-selected file paths.

- virgil_sample returns the archived replay.
- compare_losses takes csv_text and optional receipt_json as a JSON object.
- revision_range takes selected, recent, fixed and outcome as integers.
- payroll_replay takes month in YYYY-MM form.
- economic_replay accepts series cpi, ruc or ipt and a reference month. A missing month yields an error.

## Reproduce

    python stability.py
    python prove.py
    OPENBLAS_NUM_THREADS=1 python run.py
    python build.py
    python integration.py
    python test.py

Training uses numpy 2.3.5 and scikit-learn 1.8.0. Browser tests use Playwright Python and /usr/bin/chromium. The pinned typeshi compiler revision is in typeshi.rev. To regenerate gate.js, obtain site/src/wasm/typeshi_wasm.js as typeshi_wasm.mjs and site/public/typeshi.wasm from that revision of tickerzhq/typeshi. Run node compile.mjs typeshi_wasm.mjs typeshi.wasm and rebuild. The build step extracts one allowlisted boolean expression from the transpiled Rust. No arbitrary Rust execution or full compiler equivalence proof is claimed.

## Additional series

The source lives here. The checked-in browser build and its three companion downloads live in public/ on both domains. Run python build.py from this folder after any UI change. Copy Virgil.html as virgil-replay.html, external.json as virgil-revisions.json, agent.py as virgil-checker.txt and virgil-reproduce.txt as itself. Run python agent.py scores.csv > example.json after building. Tests use the generated files.

To reproduce the three additional studies, fetch the quarterly vintage monthly series workbooks named in external.json from the Philadelphia Fed links there. Check their SHA-256 values. Save them as ruc.xlsx, cpi.xlsx and ipt.xlsx outside this folder. Install openpyxl. Run python extend.py /path/to/workbooks followed by python otherproof.py with Lean on PATH. Generated inputs and proofs stay local. The study records monthly reference dates, earliest available quarterly verdict and later verdict (November 2026 for monthly industrial production, 2026 Q4 for the other series) in each cases array. These early snapshots may already include revisions. Missing October 2025 also prevents the November CPI change. The test uses earlier vintages only, floors averages, rounds CPI and industrial production changes to basis points and measures unemployment in tenths of a percentage point. No adjustments based on the observed results.
