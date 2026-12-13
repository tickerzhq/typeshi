# Reproducing the scoreboard

Run `npm ci` and `npm test` in [site](../) with Node 22.18 or later in a full repository checkout. The tests reproduce the results offline. They rescore recorded completions, so they do not require a provider account.

| Evidence | What it checks | Scope |
| --- | --- | --- |
| [Syntax search and agent feedback](syntax/) | Six Codex sessions, 24 tasks across two rounds. Parse each reply and compare the full program tree. | Small benchmark grammar. One batch per condition. Counts use the public o200k_base tokenizer on task and answer files. |
| [Rule repair](repair/) | Search 182 mismatches with and without keeping useful edits. | Synthetic variants of one rule, using the real browser compiler. |
| [City recount](../public/recount/) | Run the public Tickerz counters on October filings. | Archived and display-only. |
| [Web source](../web/) and [Lean certificate](../public/site.lean) | Check the listed paths and internal navigation targets after lesson expansion. | Lean checks the concrete lists. Rendering is tested separately. |

The [original harness](../../bench/) and its provider-scored leaderboard remain separate. Run the broader comparisons with pinned verifiers, equivalent tasks, separate development and test sets, repeated trials, published failures and actual model use before drawing conclusions about other languages.
