# SAT Practice App

A local, single-user SAT practice app. Pick a section, answer questions one at
a time, and the difficulty adapts per content area based on how you do.
Built to the spec in `sat-app-spec.md`.

The bank holds 240 questions from two official College Board practice tests
(132 Reading and Writing, 108 Math). `src/data/sat-practice-test-5-questions.json`
is the raw second batch, kept for reference; the app reads only
`src/data/questions.json`.

## Running it

```
npm run dev
```

Then open the `http://localhost:5173` address it prints. Press Ctrl+C in the
terminal to stop it.

> **Note:** this machine's npm cache has some root-owned files left over from an
> old `sudo npm` run, so a plain `npm install` fails with an `EACCES` error.
> Fix it once with `sudo chown -R 502:20 ~/.npm`. Until then, installs need
> `npm install --cache /tmp/npm-cache`.

## Running the tests

```
npm test
```

Two suites, both using Node's built-in test runner (nothing extra to install):

| Command | What it covers |
|---|---|
| `npm run test:lib` | The selection algorithm and answer checking, in isolation |
| `npm run test:app` | The full question flow and every component's rendering |

`test:app` compiles the app with Vite first, which is why it takes a few
seconds longer.

## How it is put together

```
src/
  data/questions.json      the 240-question bank (two official practice tests)
    visualData.js          chart data shaping + diagram geometry (pure)
  lib/
    constants.js           sections, domains, pacing targets
    bank.js                the only module that reads questions.json
    selection.js           pure selection algorithm (tiers, fallbacks, weighting)
    focus.js               attempt log -> per-domain selection weights
    sessionFlow.js         the question flow: draw -> answer -> score -> next
    answerCheck.js         multiple choice + free-response equivalence
    storage.js             localStorage load/save, with corrupt-data recovery
    stats.js               numbers for the start screen and summary
  components/              presentation only
  App.jsx                  screen wiring; the logic lives in lib/
```

The split matters for one reason: `lib/` has no React in it, so the adaptive
logic can be tested directly rather than by clicking through the UI.

## How the difficulty works

Each of the eight content areas carries its own difficulty tier (1 easy,
2 medium, 3 hard), starting at 1 and saved between sessions. Answer correctly
and that area's tier goes up one; miss and it goes down one.

When an area has no unseen question at its current tier, the nearest tier is
used instead. **This is a normal occurrence, not an edge case** — Craft and
Structure and Geometry and Trigonometry have no easy questions at all, and
every area starts at tier 1, so the fallback runs on the very first question in
those areas. Algebra and Problem-Solving have no hard questions, so it runs at
the top end too.

When an area runs out entirely, its seen-list clears, a notice appears, and it
starts a new lap.

## Which content area comes up next

The original spec gave all four areas equal weight. That has been replaced:
**areas you are missing more often come up more often.** Each area's selection
weight is

```
weight = 1 + 2 × (misses + 1) / (attempts + 2)
```

over its **last 5 scored attempts**, carried across sessions. The `+1 / +2` is
Laplace smoothing, and it is what makes this safe at small sample sizes — one
wrong answer nudges the weight instead of tripling it.

| Recent record | Weight |
|---|---|
| No attempts yet | 2.00 |
| 5 of 5 correct | 1.29 |
| 3 of 5 missed | 2.14 |
| 5 of 5 missed | 2.71 |

Three properties this is built around: the weight **never reaches zero**, so no
area starves and you keep seeing everything; all four **start equal**, so there
is no odd bias before the app knows anything about you; and it **recovers** —
fix a weak area and its weight falls back within five questions.

One extra rule: the same content area is never served twice in a row while
another is available. Weighted random alone clumps, and interleaving areas is
better practice than streaking one.

The summary's "Comes up" column shows what this is currently doing.

Miss rate is used rather than the difficulty tier deliberately: the tier already
absorbs difficulty adaptation, so a low tier means "we are serving easier
questions here", not "you need more reps".

## Skipping

Skip reveals the answer and explanation but does not score the question. It does
not move the tier in either direction and it does not feed the weighting above.
The question is added to `seen_ids`, so it will not reappear until that area
laps. Skips are written to `attempt_log` with `skipped: true` and
`correct: null`, and every accuracy figure filters them out.

## Calculator

Math questions have a Desmos graphing calculator behind the top-bar toggle —
the same engine Bluebook embeds. It keeps your expressions as you move between
questions.

It is a **docked pane, not a floating window**: it takes real space on the left
and the question column reflows into what is left, so the two share the screen
rather than overlapping. Closing it returns the question to full width.

Drag the divider between the two panes to resize (or focus it and use the arrow
keys; Home/End jump to the extremes). The calculator will not go below 320px and
cannot squeeze the question column below 420px. Because the pane is full-height
by nature, the divider controls width only. The width resets to 460px on reload.

Below 820px wide the two panes stack vertically instead, since there is no room
for two usable columns side by side.

This is the app's only runtime dependency on the network: the Desmos library is
fetched from desmos.com the first time you open the panel, so everything else
works offline. If it cannot load, the panel says so.

`src/components/Calculator.jsx` uses Desmos's public demo API key. That is fine
for personal use; for anything more, request a free key at
https://www.desmos.com/api and replace `DESMOS_API_KEY` at the top of that file.

## Answer feedback

After you submit (or skip), a multiple-choice question shows two things: why the
correct answer is correct, then a "Why not A / C / D" line for **every** wrong
choice, not just the one you picked. The choice you actually chose is marked so
it stands out among them.

This comes from the `wrong_explanations` field on each question — an object
keyed by the wrong choice ids. Free-response questions have it set to `null` and
show no such section. Rows render in choice order (A, B, C, D) rather than
object key order.

`npm run test:lib` includes integrity checks on this field: every
multiple-choice question must explain exactly its wrong choices, never its
correct one, and never with blank text.

## Question visuals

28 questions carry a `visual` field describing a figure, rendered above the stem
by `src/components/visuals/QuestionVisual.jsx`, which dispatches on
`visual.type`:

| Type | Rendered with |
|---|---|
| `line_chart`, `bar_chart`, `scatter_chart`, `system_graph` | recharts |
| `table` | a real `<table>` — more accurate and accessible than a chart |
| `triangle_diagram`, `parallel_lines_diagram`, `dot_plot` | hand-written inline SVG |

`dot_plot` is drawn by hand because recharts has no dot-plot primitive; faking
one with a scatter chart would give the dots meaningless y positions, and
counting the stack is the entire point of the figure.

A question's text should never describe a figure it also displays. Once a
visual exists, the prose duplicate is removed from the stem or passage, and a
test asserts no bracketed figure description survives anywhere in the bank.

Geometry figures are drawn **to scale from their given measurements**: the
triangle derives its third side and its angle from `adjacent_to_x` and
`hypotenuse`, so `cos(x) = adjacent / hypotenuse` holds in the picture, which is
exactly what those questions test. Data shaping and geometry live in
`src/lib/visualData.js` and are unit-tested; the components only draw.

An unrecognised `visual.type` renders nothing rather than breaking the question,
and a test asserts every type present in the bank has a renderer.

### What is deliberately never rendered

A visual may carry `note` and `answer_choice_series` fields. These are authoring
metadata, and **most of the notes state the correct answer outright** ("…matching
the correct answer of 4"). Rendering either would spoil the question, so
`VisualFrame` shows neither, and tests assert that no note text reaches the page
in any answer state.

`visual.generated: true` means the figure was redrawn from a description of the
original rather than taken from the official test. That is surfaced as a quiet
"Reconstructed figure" marker — the fact is useful, the note behind it is not.

### Testing limitation

recharts 3 builds its chart in a client effect and renders **no SVG at all**
during server rendering, so the four chart types cannot be verified by the test
suite the way the rest of the UI is. Tests confirm those components mount, size
their container and receive correctly shaped data; the drawn chart itself is
only produced in a real browser. The table and both SVG diagrams are fully
checked, because they are rendered directly rather than through recharts.

## Maths notation

Question text stores exponents as plain-text carets (`12x^3`). `src/lib/mathText.js`
parses that into tokens and `MathText.jsx` renders them as real `<sup>`
superscripts, wherever question text appears: stems, passages, answer choices,
explanations and wrong-choice reasons.

Four forms are recognised — `x^2`, `x^45` (digit runs), `a^x` (a single letter),
`x^(1/5)` and `x^((6/4)t)` (parenthesised, including nested), and `x^2-24x`
where only the digit is raised. A caret that fits none of them is left as
literal text rather than guessed at. Tests assert that no raw caret survives
rendering for any question in the bank.

Note that other notation in the bank is still plain text — `sqrt80`, `<=` and
similar are shown as written. Only exponents are converted.

## Progress data

Everything is stored in this browser under the key `sat-practice-app/v1`:
difficulty tiers, which questions you have seen, and an attempt log
(`question_id`, correct, `time_seconds`, timestamp). Nothing leaves your
machine. "Reset progress" on the start screen erases it.

The attempt log accumulates on purpose — it is what a future progress dashboard
would be built from.

## Not built (deliberately out of scope for v1)

Accounts or any server, a progress dashboard with charts, bookmarking,
picking a single content area to drill, a draggable passage divider, and
countdown/timed-test mode.
