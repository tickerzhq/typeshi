# tock.tickerz.com: design

The source of truth for how the site looks and why. Change it in the same pull request as the look.
For the brand (the `fn` mark, the compiler's own output, the voice) see [`brand/README.md`](../brand/README.md).

## The idea

The homepage opens with a failed exchange between agents. The page uses Tickerz’s live
system: Petrol (the teal-black ground, its text tones and lines, one teal accent, its down red), Geist
for words and Geist Mono for what you would type or what the compiler prints, headlines light (weight
300 to 400 at -0.03em and tighter), pill controls, 12 px cards and 8 px inner corners, the same spacing steps (4, 8, 12, 16, 24, 32, 48, 64, 96 px) and type steps (12, 13, 14, 16 px and up) as tickerz.com (Dec 15 2026), a solid bar with a hairline, and no glows, gradients or
blur. The values are read from tickerz.com's own tokens (`palette.petrol` and `palette.paper` in
`tokens/tokens.json` say which variable each came from), not redrawn. What stays tock's is the
register: the slang, the `fn` mark, and the compiler's colors, each with a job: teal means it worked
(wagmi) and is the one action, red means it didn't (ngmi), amber is a warning. Every number, error and
code sample on the site comes from the real compiler or the repo (`scripts/sync.mjs`), never typed.

## The home

The first screen leads with the question behind the language. Its primary action opens the signal experiment.
On /lab, the first section pairs a short introduction with three diagrams on the same grid.
The sender and receiver show each light as a filled or hollow circle. The middle diagram reads
eight bits clockwise from the top. Every mark below the diagrams represents a held-out pattern. The second section shows a
small model learning which four examples to ask for, with a chart and numeric comparisons.
The live page runs locally. Visitors can pause it, inspect past exchanges and save the weights. The home links directly to both experiments.

1. **First contact.** The question and the experiment split the grid evenly from 900px.
   The headline is one tone at weight 300 and scales with the space left after the column padding.
   The controls and the question share the first grid row. Opening the proof adds a second
   row under the controls so the question stays in place. Small panels use shorter labels.
   Four signal keys pair a source number with an output number and waveform. Pick two
   keys to swap their outputs. The hint reveals three examples and leaves west hidden.
   Each change updates the route, scores 38,400 attempts and compiles the translator
   locally. A shared link carries just the world and permutation. On request a worker
   runs the same two histories as the published study with this map held fixed.
   Two point clouds, drawn with three.js, stand for the populations. The right cloud lines up with the
   mirror of the left one by the share of routes completed, so the links between them run parallel only
   when the translation works. The arrows trace the first pair's actual two-step routes.
   Amber shows disagreement, teal agreement. Translate applies the selected world's permutation to
   the signal. The percentage covers every pair in that world. The chart below pools all 128 worlds.
   The follow-up compares fresh and inherited translators over nine snapshots. The underlying tables, program and proof are available at /api/contact/results.
2. **Symbols.** Each small mark is the 32 answers of an evolved predictor, read across then down.
   Pick one of eight functions to run it on the same 97 cells. Each row is one step and the last
   row is amber. Readers control playback. /api/symbols supplies the same programs to machines.
3. **The language prototype.** The next split holds an editor with three views. The benchmark's
   own parsers and renderers convert structured English, code and JSON to and from one program tree.
   A short SHA-256 prefix identifies its serialized structure. Changing views preserves the tree.
   Invalid drafts remain in the editor alongside the last valid translation. Change syntax replays a
   selected grammar from the agent pilot followed by candidates from three dry generations. Each
   switch checks the edited tree. The scoreboard links the prompts, replies, scoring code and limits.
   The draft and the translation are sized in lines (`lh`), with their padding outside the scrolling
   box, so each ends on a whole line on every screen instead of a half line.
   The prototype runs locally without calling a model.
4. **Tickerz.** Another split puts the working examples on the right. The first tab pairs an interactive
   bar chart with the code that Tickerz runs. A line at the baseline means a missing record. The reader
   can recount the October snapshot, drop one row locally and restore it. A failed comparison names the
   date and both values. The other tabs check an edit to the weekly claims rule, explain the archived
   permit proof, show Solana output and display an agent's transfer limit.
5. **Vision.** One open question leads to a roadmap and three expandable project ideas.
   The roadmap explains which pieces exist today, which are targets and which are long-term projections.
6. **History.** One row leads to `/history`, where tock's first life as a Solana language is archived:
   the playground, the exploits, the checks and the tour, the same blocks the homepage used to end on. The
   home no longer leads with crypto; the archive is labelled as history, not hidden.
   The homepage leaves 48px before each section rule on desktop and 32px on phones. Cases, checks, tour chapters and footer groups expand in place to keep the experiment within the existing page budget. A phone stacks each interactive example below its introduction.

## Structure

The site follows Tickerz's layout at 390 and 1440. Both projects use Next.js 16, React 19,
Tailwind 4, Base UI, self-hosted Geist and Phosphor icons. The [web programs](web) define
the page compositions, navigation and sitemap. The React components in each `Screen.tsx`
provide rendering and interaction. The source view on `/built` reads its own program.

- **Tailwind on the tokens** (`src/app/tw.css`): the theme is cleared and refilled with names for tock's tokens
  (`bg-raised`, `text-ink-2`, `text-section`, `rounded-card`), so a class can only reach a token. Breakpoints are the
  grid's only: `sm` 600, `md` 900, `lg` 1100. No preflight: pages still on CSS modules keep their element styles, and
  `globals.css` sits in the base layer so a utility on an element wins over it, as tickerz.com sets it.
- **Spacing is Tailwind's 4px step, with tickerz.com's numbers** (`tk-home.css`): a section is 80px, a hairline, 32px,
  the heading (48 and 24 on a phone), its content 40px under (28); the homepage uses the tighter spacing below. Cards are
  16px apart (12 on a phone) with 16px inside; a row is 20px above and below; actions are 8px apart.
- **Homepage rhythm.** The opening row starts 32px below the bar, 48px on tablets and 56px
  from 900px. Each major section leaves 32px above its rule and 24px below on narrow
  screens, then 48px and 40px when the columns split. The text column reserves 20px,
  then 32px at desktop width, in addition to the 16px grid gap. This keeps every chart
  and editor on the same column while leaving room for long titles. A right-aligned
  chevron marks each expandable row.
- **Controls on Base UI**: the phone menu is a Dialog (`src/components/ui/Sheet.tsx`, tickerz.com's), the Tickerz panel uses
  Tabs with an indicator that slides 300ms on ease out expo (tickerz.com's reveal; no bounce, none for reduced motion).
- **Checked** by `tests/grid.spec.ts` at 390, 768, 1024 and 1440: every section starts on the gutter, the editor and recount on
  column 5 at tablet width and column 7 on desktop, sections are spaced alike in 4px steps, cards in a row are one size, rows are 44px or more.
  A separate check measures navigation, control wrapping and translation at 13 widths from 320 to 1920.

- **Frame and grid.** A 1440px frame, 16px outer margins on phones, 32px from 600 and 48px from 1100, 4 columns on a phone, 8 from 600px,
  12 from 1100px, 16px apart. Layout changes only at 600, 900 and 1100 (`globals.css`).
- **Bar.** The mark, the main sections and pages as plain words (the current one with a 2px teal underline), GitHub and the
  theme. Below 1100px the links move into a full-screen menu with a 44px icon tile per page and one line,
  the rest in two columns, two buttons at the bottom (`SiteHeader`). When large type leaves less than 20rem, the links stack and the actions scroll with the menu. Pages and their lines live in `src/lib/pages.ts`,
  which the bar, the menu, the footer and the side list all read.
- **Sections** (`.sec`, `SecHead`): a hairline, then a 32px heading that links to its page with an arrow, and
  one line under it.
- **Cards** (`.cards`, `.card`): 12px corners, the strong line, the panel ground; four across from 1100px, two
  from 600px, and one sideways row that snaps on a phone, each card 78% wide so the next one shows.
- **Rows** (`.rows`, `.row`): hairlines between, a name and one line, a circled arrow at the end.
- **Reading pages** (`ReadingFrame`): from 1100px the site's groups on columns 1 to 3, the page on 4 to 9,
  "On this page" on 10 to 12, both sides held in view. Below 1100px the page alone.
- **Footer**: a hairline, the groups under 12px mono labels (four across, two on a phone), the legal line.
- **Icons** use Phosphor through the shared Glyph component, with the same glyph as tickerz.com and Labs for every name
  the sites share (a caret for back and next, an arrow up and right for a link out, an arrow only where one value becomes
  another). The brand mark and the four
  language diagrams are original artwork. Status icons always accompany readable text.

Before Nov 22 2026 the home also held every banned move, three error transcripts, the escalation, the
error codes, the confessions, the keyword table and how it works: 5,879 px at 1440 and 8,412 px on a
phone. Those now live on `/opinions` and `/keywords`; `tests/site.spec.ts` holds the home to 5,000 px on desktop and 6,400 on a phone. The research behind this, with screenshots of
bun.sh, gleam.run, ziglang.org, deno.com, roc-lang.org, astro.build, svelte.dev, biomejs.dev,
tailwindcss.com, Geist and linear.app, is in the pull request that made the change.

## Proof routes

The header and phone menu link to Tickerz, Genesis, first contact, live, proofs, the scoreboard and history. The Solana pages (tour, playground, exploits, opinions, keywords, the checks) sit under History in the footer. Roadmap is in the phone menu and footer. The sitemap and `llms.txt` include the proof, benchmark and roadmap routes.

The local CSV picker extracts one calendar date per row on the device. It can generate a display-only rule for up to 512 dated rows. The receipt hashes the normalized date column.

Lean replay exports a proof of the tally over supplied daily dates and an unsigned JSON receipt. The receipt records the date window, readings, hashes and proof. The browser only exports the proof. Lean runs separately. The sample is checked by the Lean kernel in CI.
Scoreboard displays dated measurements from `bench/` and labels comparisons that have yet to run.

## The mark

The mark is the header's `fn` tile: `fn` in Geist Mono Bold, dark (`text-on-accent`) on a brand-teal tile
(`accent-fill`) with corners a sixth of its side, before the mono name (`.tile` in `SiteHeader.module.css`).
Every site in the research leads with a mark the eye can find. Since Nov 22 2026 it is also every icon
and the corner of every share card (below), so a tab, a home screen and a link preview all show the
same tile. `brand/README.md` has the rules for using it.

## Icons

One drawing, `scripts/icons.mjs` (`npm run icons`), makes all of them. The letters are Geist Mono's own
outlines, read out of `src/fonts/static/GeistMono-700.woff` by `scripts/glyphs.mjs`, so the icon never
depends on a font the reader has; the colors are the tokens. Research (Vercel, Linear, Bun, Gleam) is in
the pull request that added them.

| file | size | why |
|---|---|---|
| `src/app/icon.svg` | any | the tab. Linear's filled tile: it holds on a dark or a light tab bar. With a light scheme it gets a hairline in the light theme's dark teal, because teal on white has about 1.5:1 of edge |
| `src/app/favicon.ico` | 16, 32, 48 | for crawlers, feed readers and anything that asks for `/favicon.ico` without reading the page |
| `src/app/apple-icon.png` | 180 | iOS reads neither SVG nor the manifest. Full bleed: iOS rounds the corners and paints transparent ones black |
| `public/icons/icon-192.png`, `icon-512.png` | 192, 512 | the manifest (`src/app/manifest.ts`), the tile as the tab shows it |
| `public/icons/icon-maskable-512.png` | 512 | full bleed, `fn` at 46% of the side, inside the middle 80% that Android's circles and squircles keep |

At tab size `fn` spans two thirds of the tile so it reads at 16 px; the app icons give it more room.
Each PNG carries a hash of the drawing it came from (a `tEXt` chunk), and `scripts/icons.test.mjs` fails
when a drawing changes and its pictures weren't redrawn, without failing when a Next.js update renders
the same drawing a pixel differently.

## Share cards

Every page has its own 1200 x 630 card, drawn at build by `next/og` (Satori and resvg) from one template,
`src/lib/card.tsx`, the way Linear and Bun template theirs: the mark and wordmark with the version, the
page's path, where you are (`tour · basics · lesson 2 of 25`), the title in Geist 700, and real compiler
output in a terminal on the ground. Each route has an `opengraph-image.tsx`; the 25 lessons
share one with `generateStaticParams`, so every card is a static file.

| card | the terminal shows |
|---|---|
| `/` | The Friday sentence, Saturday period binding and actual SHI009 diagnostic from the altered `$LAYOFFS` example |
| `/play`, `/keywords` | lines of `gm_counter` beside the Rust the compiler writes for them (the phrasebook and `keywordPairs`, both checked by `sync.mjs`) |
| `/tour` | the five chapters and their lesson counts |
| `/exploits` | `tock check` refusing the biggest exploit, with its name and loss in the caption |
| `/history` | `tock check` refusing the last exploit in the ledger, with its name and loss in the caption |
| `/opinions` | `tock check` on a Friday deploy |
| `/tour/<lesson>` | the line of `lib.rs` the solution writes that the lesson checks for, or the error or warning it is about (`proof` in `content.json`, from `sync.mjs`) |
| `/built` | `.shi` to `lib.rs` to the wasm, its gzipped size, and the page count |

Satori can't read the site's variable WOFF2, so `src/fonts/static/` holds static WOFF instances (400 and
700) cut from those same files with fontTools. The title steps down with its length (136 px for a short
one, 80 for a long one) so it never takes more than two lines; a long line of Rust shrinks to fit, down to
17 px, and is never cut. `pageMeta()` (`src/lib/meta.ts`) gives every page its own `og:title`,
description, canonical address and `twitter:card` `summary_large_image`; before, every page inherited the
home's.

## Pages

| path | what it is |
|---|---|
| `/` | the home, above |
| `/play` | the playground, full screen |
| `/p/<code>` | a shared program: the playground opened on it. Share makes these (the program is in the path, compressed), so the server can run the compiler and the link preview shows the program's first error as the CLI prints it, or its first lines and wagmi. Rendered per request, the card cached at the edge, kept out of search. Old `/play#code=` links still open |
| `/tour`, `/tour/<lesson>` | the tour index and its 25 lessons |
| `/exploits` | the exploit benchmark: every file in `docs/exploits`, biggest loss first. A hairline ledger (name, loss in red, year, check), then one case per exploit: the facts and the source beside the error the compiler prints for it, and a try-it link. `sync.mjs` fails the build if the wasm accepts one or refuses it with another check. It ends on what no compiler stops (stolen keys, prices) |
| `/history` | the archive of the Solana language: playground, exploits, checks and tour, as the home once ended |
| `/opinions` | banned moves (each with a try-it link), three real error transcripts, the escalation, codes 0x1 to 0x6, the confessions |
| `/keywords` | the keyword table with search, and how the compiler works |
| `/built` | how it's built: from `.shi` to the screen, the stack with versions read at build, the design system, the checks, the open files |
| any other path | our own 404 (`not-found.tsx`): the site's header, tokens and theme, and every page as a row |

## Tokens

All colors, type steps, space steps, corners, sizes and durations live in [`tokens/`](tokens), in the
W3C Design Tokens format ([DTCG 2025.10](https://www.designtokens.org/TR/2025.10/), the first stable
version):

| file | what it holds |
|---|---|
| `tock.resolver.json` | the order the others apply in: the base set, then a `theme` modifier (dark, light), then `contrast` (normal, more) |
| `tokens.json` | primitives (the OKLCH palette), the dark theme's semantic colors, type, space, radius, size, duration, easing |
| `light.json` | the light theme: the same semantic names, other values |
| `contrast-more.json` | what changes when the system asks for more contrast |

`npm run tokens` (also run before `dev` and `build`) writes two files from them, both generated, neither
edited by hand:

- `src/app/tokens.css`: the CSS variables. Each semantic color is `light-dark(light, dark)` inside
  `@supports`, with the dark value as the fallback, so a browser without `light-dark()` still gets the dark site.
- `src/lib/tokens.ts`: every variable name as the type `TokenVar`, `v("name")` for a checked `var(--name)`,
  and each theme's colors as sRGB hex for the places CSS can't reach (the share cards, the icons).

The icons come from the same colors through `npm run icons` (above).

The tokens are public at `/tokens/tock.resolver.json` (and its three sets), so any tool or agent can
build on the same values.

### Two layers

- **Primitives** (`palette.*`): OKLCH ramps. A step's number is (1 minus lightness) x 1000, so `gray-855`
  is lightness 0.145, a bigger number is darker, and equal steps look equally far apart, because OKLCH
  lightness is perceptual (the reason Linear moved its themes to LCH).
- **Semantic** (`color.*`): what components use. `surface` (page, raised, sunk, terminal), `text`
  (primary, secondary, tertiary, and the colors that sit on fills), `border`, `accent` (text, fill,
  fill-hover, selection), `state` (error, warning), `syntax` (the editor), `overlay` (tints that work on
  any surface). Components never name a primitive.

### Themes

- **Dark is the look and the default.** Like Linear's marketing site, the site is dark by design.
- **Light** is the brand's light palette (the README header's light colors), for reading in daylight. The
  half-filled circle in the header turns it on and the choice is remembered (`localStorage`
  `tock:theme`). A script in `<head>` applies it before the first paint, so there is no flash.
  Light is Tickerz's paper ground; accent text turns its dark teal (`palette.paper.brand`), because the
  bright teal fails contrast as text on paper; the bright teal stays as the button fill.
- **More contrast** follows the system (`prefers-contrast: more`): secondary and tertiary text move to
  near-primary, borders darken, the error red lightens.
- **Display P3**: `red-290` (ngmi) is mapped into sRGB as its token value; screens with P3 get its full
  chroma from the token's extension (`@media (color-gamut: p3)`). Everything else already fits sRGB, so
  nothing else changes on a P3 screen.

### Contrast

`scripts/contrast.test.mjs` checks every text color on every surface it sits on, in all four
resolutions (dark, light, and each with more contrast). WCAG 2.2 AA (4.5:1) is the rule. APCA is the
second look, with a floor per job from [APCA in a Nutshell](https://git.apcacontrast.com/documentation/APCA_in_a_Nutshell.html):
Lc 75 for primary text, 60 for body copy, 45 for accent, state and syntax colors, 30 for meta text.
The test prints the lowest pair per color. On Nov 22 2026 the dark theme's secondary text moved from
lightness 0.74 to 0.77 to reach Lc 60 for body copy.

## Type

Geist and Geist Mono (SIL OFL 1.1), self-hosted, variable, cut to Latin (`src/fonts/`, 65 KB for both).
Sans has next/font's metric-matched Arial fallback; the mono fallbacks share Geist Mono's 0.6 em advance,
so lines keep their length while the font loads.

Two roles. **Geist Sans** is the reading and display face: headings at 700 (`--weight-heavy`) with tight
tracking (-0.02 to -0.06 em, tighter as they grow), body, navigation, buttons and labels. **Geist Mono** is
for code: code samples, the terminal, the editor, the `tock` wordmark, `--gigamaxx`, file names. Before
Nov 22 2026 mono did every job and the site read as a terminal printout; Vercel's Geist, Bun, Deno and
Biome all keep mono for what you type.

A fluid scale in the manner of [Utopia](https://utopia.fyi/blog/designing-with-fluid-type-scales/): each
step has a size at 320 px and at 1240 px, and `clamp()` moves between them. The three biggest also have
a `fit`, the most of the screen's width they may take (title 11vw, heading 13vw, display 19vw), so with
large system text a word still fits on a phone. It never binds at the default text size. Ten steps, named
for their job:

| step | 320 to 1240 px | for |
|---|---|---|
| `--step-label` | 11.5 to 12 | versions, counts, column heads |
| `--step-code` | 12.5 to 13.5 | code, the terminal, the monospace interface |
| `--step-small` | 14 to 15 | notes, tables, the footer |
| `--step-body` | 16 | body text |
| `--step-input` | 16 | every field you type in or pick from on a touch screen, and the keyword search everywhere |
| `--step-lede` | 17 to 19 | the lede, the name in the header |
| `--step-subhead` | 20 to 24 | sections on a page |
| `--step-title` | 30 to 46 | section headings, the statement, lesson titles |
| `--step-heading` | 38 to 64 | page headings |
| `--step-display` | 60 to 132 | lock in fn., one line from 320 px up |

Headings use `text-wrap: balance`; paragraphs and list items use `text-wrap: pretty` (Firefox falls back
to normal wrapping). Numbers that change use `tabular-nums`, and number columns in tables align right. Body copy is held to 56 to 72 characters.

**No zoom on a phone.** iOS Safari zooms the page into a text field under 16 px the moment it gets focus,
and a zoomed page scrolls sideways. So on a touch screen (`pointer: coarse`) every field you type in or
pick from is `--step-input`, 16 px: the editor (and the boot text that stands in for it while it loads),
the example picker and the keyword search. With a mouse the editor stays at `--step-code` and the picker
at `--step-small`. The editor's lines wrap at 16 px as they did before, and its scroller holds anything
that can't wrap, so it never widens the page. Why the pointer and not a width: GitHub's Primer sets its
fields to 16 px only under `@supports (-webkit-touch-callout: none)` (iOS) and goes back to 14 px from
768 px up, which leaves an iPhone on its side (844 to 932 px wide) zooming. The pointer covers every phone
and tablet in either orientation, and it is the media query the 44 px targets already use. The viewport
keeps pinch zoom: no `maximum-scale`, no `user-scalable=no`. `--step-input` never drops under 16 px
(`scripts/tokens.test.mjs`).

## Space and layout

Space steps are multiples of 4 px; the larger ones grow from 320 px to 1240 px (`--space-3xs` 4 px up to
`--space-3xl` 72 to 112 px). Three layout primitives in `globals.css`, after Every Layout: `.stack`
(a column with one gap), `.cluster` (a row that wraps) and `.grid` (as many columns as fit, no
breakpoints). The banned-move cards and the how-it-works steps use `subgrid`, so each card's name, joke
and link line up with their neighbours.

Components fit their box, not the viewport: the header and the playground use container queries
(`container: header`, `container: playground`). The header gives way in order (the section links, then
the version, then the word ground and the GitHub label, then the GitHub icon, which is in the footer
too, then the name beside the `fn` tile) so it fits at 320 px. Its breakpoints are in em, so they move
with the reader's text size. Long words wrap: the body sets `overflow-wrap: break-word`, so a word longer
than its line (a lesson name like `golden_parachute`, a move like `deploy_on_friday!`) breaks where it
must and nowhere else, and a one-column grid is `minmax(0, 1fr)`, never `auto`, so its longest word can't
widen it. Buttons, the lesson tabs and a chapter's progress meter wrap to a second line before they leave
the screen. On a touch screen its targets are 44 px, so below 400 px its gaps close up: with them, the row
was 17 px too wide at 320 px and a phone widened the page by 1 px to hold it. Nothing scrolls sideways
from 320 px up (`tests/system.spec.ts`), on every page and every lesson with 125%, 150% and 200% system
text (`tests/layout.spec.ts`, which names what sticks out, text included), and on a touch screen at 320, 375, 390 and 430 px no page does, on any route or
lesson, before or after you type, build, switch tabs or pick an example (`tests/phone.spec.ts`). That
test also fails when the phone grows its layout viewport to hold a page, which a plain `scrollWidth`
check misses.

## Copy

Every line earns its place. No all caps anywhere; headings are lowercase, prose is sentence case. Cut any
sentence that repeats a heading, a label, a count already on screen, or another line on the page, and any
reassurance that only describes the site. Counts, real compiler output, links and the install command
stay. `tests/share.spec.ts` fails if a page renders all-caps text outside code.

## Analytics

Vercel Web Analytics and Speed Insights, on Vercel only (no cookies, nothing to consent to). Events:
`build` (with `ok`), `share`, `example`, `dialect` (with `slang` or `plain`), `lesson_passed` (with the
lesson), `solution_shown`, `tour_finished`. Both have to be turned on in the Vercel project.

## Color with a job

| color | token | means | where |
|---|---|---|---|
| teal (Tickerz's brand) | `accent-*` | wagmi: it worked, and go | the one button per page, `fn` in the headline, passes, the slang in the editor, the tour's door |
| red (Tickerz's down) | `state-error` | ngmi: it didn't | errors, banned moves, `rug!()` in the lede, the opinions door |
| amber | `state-warning` | a warning | warnings, the first strike of the escalation |
| amber to red | `color-mix` of the two | it's getting worse | the escalation on the home, one step per failure |
| plain text | `syntax-keyword` | a Rust keyword | keywords stay plain so the slang carries the color. No violet: Tickerz has no purple (Nov 6 2026) |

Nothing is colored for decoration. A new color needs a job first.

## Components and states

- `PageHead` (the top of `/tour`, `/opinions`, `/keywords` and the 404), `SecHead`, `HeroProof`, `Icon`, `SiteHeader`, `ReadingFrame`, `Footer` (every reading page; not the playground or a lesson,
  which fill the screen) and the global `.button` (the brand-teal button, the primary action, and `data-quiet` for a second
  way in).
- One tabs primitive (`src/components/Tabs.tsx`) for the playground and the lesson, after the WAI-ARIA
  tabs pattern: one tab in the tab order, arrow keys and Home and End move, each tab names its panel.
- Native elements first: `select`, `button`, `details` where it's enough.
- One slang/plain switch (`src/components/DialectSwitch.tsx`) wherever the site edits a program: the
  playground (home, `/play`, `/p/<code>`, every example and every exploit's "try it") and each tour
  lesson. A switch holding two mono words, `slang` and `plain`, the chosen one on `overlay-strong`; after
  the WAI-ARIA radio group pattern (one option in the tab order, arrow keys and Home and End move and
  choose, `aria-checked`). In the playground it sits beside the example picker and takes the rest of that
  row on a narrow box; in a lesson it ends the `lib.shi` bar, where a touch screen drops the `⌘↵` hint
  to make room. Plain words come from the compiler's own rewrite (`plain()` in the wasm), so the Rust
  never changes. Back without an edit gives the exact slang; after an edit `src/lib/dialect.ts` puts the
  slang words back and keeps them only if the compiler's plain rewrite agrees, else the text stays as
  typed, which compiles the same. The choice is kept in `localStorage` (`tock:dialect`, like the
  theme) and every program the reader opens follows it. The editor colors a plain keyword like the slang
  it stands for, only where the compiler reads it as one (`program vault {`, `instruction fn`, not a
  field called `unit`), from `WORDS` in `src/dialect.rs` via `sync.mjs`. `tests/dialect.spec.ts` checks it.
- Every control has hover, `:focus-visible` (a 2 px accent outline), active (pressed buttons scale to
  0.97) and disabled. The playground is `aria-busy` and its build button is disabled until the compiler
  and the editor are ready.
- On a touch screen (`pointer: coarse`) every control is at least 44 px tall (`--size-target`), and every
  field is at least 16 px (`--step-input`, under Type).
- While CodeMirror loads, the editor shows the program as plain text laid out like the editor
  (`BootCode`), so the code is the first thing a phone paints.

## Motion

Durations (`--dur-press` 120 ms, `--dur-hover` 150 ms, `--dur-state` 200 ms, `--dur-page` 400 ms) and
easings (`--ease-out`, `--ease-in-out`) are tokens. Back and next in the tour are cross-document
navigations with `@view-transition { navigation: auto }`: the lesson text slides left going forward and
right going back, 56 to 72 px, and the header stays put. Other page loads skip the transition.
`prefers-reduced-motion` turns every transition and animation off.

## Agents

`/llms.txt` is built from the same `content.json` as the pages: what tock is, every keyword and the
Rust it becomes, the banned moves, the fixed error codes, a whole program and the tour. The tokens are at
`/tokens/`. This file is the design source of truth.

## Checks

- `npm test`: the generated token files match `tokens/`, the token files have the DTCG shape, every color
  fits sRGB (and P3 where given), no stylesheet or component sets a color, type size, corner, duration or
  space value by hand, every variable read exists and every semantic color is used, `--step-input` is at
  least 16 px, every text pair passes contrast, and every icon matches its drawing.
- `npm run e2e`: the real compiler in the browser, axe in both themes on every page (the 404 included),
  320 px, 44 px targets on a phone, the tabs, the light theme before the first paint, the 404 in the
  site's colors whatever the system says, the home's proofs matching the compiler, the home's height,
  `llms.txt` and the tokens, the icons and the manifest, a 1200 x 630 card and its own `og:title` on every
  page (all 31), and `/built` from the footer. On a touch screen (`tests/phone.spec.ts`): no field under
  16 px on any page at 320 and 390 px, every lesson included; no page wider than the phone at 320, 375, 390
  and 430 px, on load and after you focus the editor, type a line longer than the screen, build, switch
  every tab, open the picker and load every example, or search the keywords. With a mouse, the editor and
  the picker keep their sizes.

## Changes

- **Dec 14 2026, plain words**: the compiler reads a plain dialect (`program`, `instruction fn`,
  `transfer!`) as well as the slang, to the same Rust. The playground and the tour gained one slang/plain
  switch (Components and states). On a narrow playground the example picker keeps at least 9rem, the
  switch sits beside it, and `/play`'s Lean replay link takes its own row when the three don't fit.

- **Nov 23 2026, large text**: with 200% system text (Android's largest) on a 320 px phone, 30 pages
  scrolled sideways, and three lessons did at 150%: one-word names like `golden_parachute` didn't fit
  their column, buttons didn't wrap, and the lesson tabs, the playground's buttons and a chapter's meter
  stayed on one row. The layout test checked one lesson and stopped at 150%, so it never saw them. It now
  checks every page and lesson up to 200%, 34 pages at 15 sizes. Making it fit wasn't enough: words broke
  mid-word (`breaki` / `ng`), so the display, heading and title steps gained a `fit`, the most of the
  screen's width they may take (19, 13 and 11vw). It never binds at the default text size on any phone.
  Names break after an underscore (`golden_` / `parachute`, `src/lib/wbr.tsx`), the home's doors stack
  their number above the name, and the skip link hides by its own height, since its edge showed over the
  header. The site's home is https://tock.tickerz.com.
- **Nov 24 2026, tickerz.com's stack**: Tailwind 4, Base UI and lucide-react at tickerz.com's versions; the bar, the
  phone menu, the footer, sections, cards and rows rebuilt with them and with tickerz.com's spacing numbers; a grid
  audit in the e2e suite. Fixed: the old global `.grid` and link underline sat outside any layer and beat utilities.
- **Nov 24 2026, tickerz.com's structure**: the site now follows tickerz.com's grid, bar, phone menu, sections,
  cards, rows, docs frame and footer (see "Structure"), and the home takes the best language sites' order: a split
  hero with the install and a tabbed proof card, four reasons with icons, then sections that lead to their pages.
  The doors and the closing section are gone. Fixed: on a phone the home's tour button and the menu's actions
  wrapped to two lines, and the header pushed the page sideways at 320px with 200% text.
- **Nov 22 2026, no zoom on a phone**: the site scrolled sideways on a phone because iOS Safari zoomed in
  when you tapped the editor (12.6 px) or the example picker (14 px). On a touch screen every field is now
  `--step-input`, a new token at 16 px; a mouse keeps the old sizes. Fixed on the way: at 320 px on a touch
  screen the header's 44 px targets made its row 17 px too wide, and the page came out 321 px. New checks
  in `tests/phone.spec.ts` and `scripts/tokens.test.mjs`.
- **Nov 22 2026, icons, cards and /built**: the `fn` tile is the app icon: `favicon.ico`, an `icon.svg`
  that adapts to a light tab bar, a 180 px `apple-icon`, and a manifest with 192, 512 and maskable 512, all
  from `scripts/icons.mjs` and Geist Mono's outlines. Every page, each lesson included, has its own share
  card from `src/lib/card.tsx`, with real compiler output. `/built` says how it's made, linked from the
  footer. Fixed: every page shared the home's `og:title` and `twitter:title`.
- **Nov 22 2026, the redesign**: a short home (hero, the live compiler on a lit stage, a statement and
  three proofs of real output, four doors, a close) instead of the docs on one page; `/opinions` and
  `/keywords` are their own pages, as the nav already said; Geist Sans for headings and reading, mono only
  for code; color with a job (lime, red, amber, violet); `--step-subhead` and `--weight-heavy`;
  `--step-display` starts at 60 px so the headline fills a phone; the footer on every reading page; our
  own 404, in the site's colors. Fixed: Next's built-in 404 set its own body colors from
  `prefers-color-scheme`, so with the system in light and the site in dark it showed a dark header over a
  white page with a black wordmark.
- **Nov 22 2026**: tokens moved into DTCG JSON with a resolver; a light theme from the brand's light
  palette and a more-contrast mode; the fluid type and space scales; container queries, subgrid and the
  layout primitives; one tabs primitive; 44 px touch targets; fonts cut to Latin; the playground paints
  its program before the editor loads; cross-document slides in the tour; `/llms.txt` and `/tokens/`.
  Fixed on the way: the header overflowed at 320 px, and on phones a lesson's terminal and lib.rs panes
  were 0 px tall.
- **Nov 24 2026, the Tickerz look**: tock lives at tock.tickerz.com and is a Tickerz project, so it
  wears the parent's live system instead of its own. The source was tickerz.com as served (measured in
  a browser: Petrol ground, Geist with 400-weight headlines, teal pill primary, outline pill secondary,
  12 px cards, a plain bar), not Tickerz's DESIGN.md, which still described square corners. Lime and
  violet left the palette (lime is a color other brands own; Tickerz has no purple); the stage light,
  the card's glow and the bar's blur went; buttons, the select and the theme toggle are pills; the
  primary button's APCA floor is Lc 60, the job's floor for a 16 px label, which Tickerz's own button
  (Lc 69.5) clears.
- **Dec 15 2026, direction B, the instrument**: the site read as hand-made, so it moved toward a precise
  instrument. The First contact picture is a three.js scene instead of hand-drawn canvas shells; headlines
  drop to weight 300 (page titles) and 400 (sections); buttons, tabs, selects and icon buttons lose the
  pill for the 4 px control radius, cards go from 12 to 6 px, tags are 4 px, and meters and result bars
  are square. The palette and Geist stay, shared with tickerz.com. Three directions were compared as
  previews (research paper, instrument, editorial) and B was chosen.

## Origin

`/origin` is a wall of clay the size of the window, and the page is the experiment itself. The founder's brief was cut marks,
clay, bone and texture, ancient or alien, and "a language that doesn't say anything". Writing began as tokens pressed into
clay to keep count ([Schmandt-Besserat](https://sites.utexas.edu/dsb/tokens/the-evolution-of-writing/)).

- **Understood by using it.** Type anything. Two networks invent a mark for each letter when the page opens (`src/lib/tongue.ts`).
  The partner reads the words back and a network that never met them reads nonsense. Nothing has to be explained first.
- **The page lays out the marks.** Each is an element with `data-bits`, and the clay (`src/components/clay.ts`) draws it where the
  layout put it. `tests/origin.spec.ts` checks that no mark touches a word at seven window sizes.
- **A mark is its message.** Eight bits, eight strokes, each always in the same place (`src/lib/marks.ts`). The programs in
  `bench/wordless` are braille cells of eight dots, so the same script writes them.
- **Filled means it works.** A mark is filled once its pair has finished learning, or once its program works. Until then it is bare.
- **One low light from the side** follows the pointer, the way worn tablets are read. The clay is even and nearly black, so words
  stay readable on it. The page is dark in both themes and the clay's colors live in the shader.
- Plain WebGL through three.js, fewer pixels when a machine is slow, nothing drawn off screen, everything finished at once with
  reduced motion, and the same marks drawn flat without WebGL.
- Labs opens on the same clay in pale plaster, with a population of agents on it. `labs/tests` keeps the two copies alike.

## First contact

The World page turns a replay into two family trees. Read the two circles from their centers to their rims.
A fine strand is one actual parent-child link. Surviving branches stay bright. Dots mark mutations.
The two hues come from the accent and the compiler’s string token. The colors name the groups, with
A and B repeated in the labels. They carry no judgment of success. Pressing Make contact connects
the circles at the generation that contains migrants. Rewinding preserves that event.

The scores and controls remain HTML. The canvas is decorative. Shared links and reduced-motion
visits start paused. The score table and all 128 paired runs remain available without animation.
The graph shows every result, including losses. Select any mark for the same seed, migration and
final generation. The tour and compiler remain on the home grid alongside the new primary action.

## Genesis

The split pairs an elementary cellular automaton with a program synthesized from the two agents’ predictions.
Every row in the diagram follows the selected rule. The six controls change the world and program together.
The starting example is generation five of seed ten, chosen for an interpretable bit expression. Visitors
can replay all generations, including regressions. Source bytes, channel bits and task accuracy appear
separately. The human preference exercise starts on request. Both APIs are static and link back to the
same interactive replays. The header collapses when a larger text setting leaves too little room.
