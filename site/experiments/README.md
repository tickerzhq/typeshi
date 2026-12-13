# Reproducing the scoreboard

Run `npm ci` and `npm test` in [site](../) with Node 22.18 or later in a full repository checkout. The tests reproduce the results offline. They rescore recorded completions, so they do not require a provider account.

| Evidence | What it checks | Scope |
| --- | --- | --- |
| [Syntax search and agent feedback](syntax/) | Six Codex sessions, 24 tasks across two rounds. Parse each reply and compare the full program tree. | Small benchmark grammar. One batch per condition. Counts use the public o200k_base tokenizer on task and answer files. |
| [Rule repair](repair/) | Search 182 mismatches with and without keeping useful edits. | Synthetic variants of one rule, using the real browser compiler. |
| [City recount](../public/recount/) | Run the public Tickerz counters on October filings. | Archived and display-only. |
| [Web source](../web/) and [Lean certificate](../public/site.lean) | Check the listed paths and internal navigation targets after lesson expansion. | Lean checks the concrete lists. Rendering is tested separately. |

The [original harness](../../bench/) and its provider-scored leaderboard remain separate. Run the broader comparisons with pinned verifiers, equivalent tasks, separate development and test sets, repeated trials, published failures and actual model use before drawing conclusions about other languages.

## GitHub language recognition

GitHub uses [Linguist](https://github.com/github-linguist/linguist/blob/main/CONTRIBUTING.md#adding-a-language) for language statistics. The project already has an [MIT TextMate grammar](../../editors/vscode/syntaxes/typeshi.tmLanguage.json), a [real rule](../../rules/layoffs.shi) and [programs](../../examples/). GitHub currently highlights `.shi` as Rust through the [fallback](../../.gitattributes).

At the Dec 13, 2026 review, 76 indexed typeshi sources were identifiable in the public project before this change. [Linguist’s requirements](https://github.com/github-linguist/linguist/blob/main/CONTRIBUTING.md#language-extension-and-filename-usage-requirements) for a multi-file extension start at 2,000 indexed files in the last year, excluding forks, with broad use across independent owners. Other formats also use `.shi`.

To reassess adoption, [search public sources](https://github.com/search?type=code&q=NOT+is%3Afork+is%3Apublic+path%3A*.shi+%28stealth_launch+OR+no_cap+OR+deadass%29), check that the results really use typeshi and repeat without dominant owners. Once eligible, the upstream submission needs usage evidence, a language entry, a licensed grammar, representative samples, an assigned ID and passing Linguist tests.
