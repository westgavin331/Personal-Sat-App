# SAT Practice App — Build Spec

## What this app is

A single-user (local, no login) SAT practice web app. The user picks a section
(Reading & Writing or Math), gets served questions one at a time from a real
question bank, and the app adjusts difficulty per question-type based on
whether they got the previous question of that type right or wrong. Layout
should closely resemble the actual digital SAT Bluebook app.

I am not a software developer. Please:
- Explain any setup commands before I run them.
- Keep the stack simple — plain React (Vite) frontend, no backend server
  required for v1. All data (question bank + progress) can live in the
  browser via localStorage. No auth, no accounts.
- Build in stages and let me check each stage before moving to the next:
  (1) data loading + question display, (2) answer checking + explanations,
  (3) adaptive difficulty logic, (4) Bluebook-style layout polish,
  (5) pacing timer, (6) session summary / progress view.

---

## 1. Question bank

A seed file of 120 real, official SAT questions (from a College Board
practice test) is provided as `questions.json`. Load this as static data at
build time — no need to fetch it from a server.

### Schema

```json
{
  "id": "rw-m1-01",
  "section": "reading_writing",
  "domain": "expression_of_ideas",
  "difficulty": 2,
  "passage": "string or null",
  "stem": "question text, may include \\n\\n for paragraph breaks",
  "choices": [
    { "id": "A", "text": "..." },
    { "id": "B", "text": "..." },
    { "id": "C", "text": "..." },
    { "id": "D", "text": "..." }
  ],
  "correct": "B",
  "explanation": "why B is correct",
  "source": "PT4 M1 Q1",
  "generated": false
}
```

Notes:
- `passage` is null for most Math questions and some R&W ones (word-in-blank
  questions embed the passage in `stem` instead — render `stem` as-is,
  respecting `\n\n` as paragraph breaks).
- Some Math questions have `choices: null` — these are **student-produced
  response** (free entry) questions. `correct` is the exact string the
  answer should match (e.g. `"9"`, `"0.2"`, `"45/51"`). For free-response
  questions, accept reasonable equivalent forms if easy to check (e.g. "0.2"
  and "1/5" should probably both work) — but don't over-engineer this; exact
  match plus simple fraction/decimal equivalence is enough for v1.
- Sections: `"reading_writing"` | `"math"`
- R&W domains: `information_and_ideas`, `craft_and_structure`,
  `expression_of_ideas`, `standard_english_conventions`
- Math domains: `algebra`, `advanced_math`,
  `problem_solving_and_data_analysis`, `geometry_and_trigonometry`
- `difficulty`: 1 (easy), 2 (medium), 3 (hard)

### Known gap

Geometry & Trigonometry (8 questions) and Craft & Structure (7 questions)
are thin domains in this seed set. Don't build anything that assumes each
domain has a large pool — the "ran out of unseen questions" fallback (see
difficulty algorithm below) will get exercised often for these domains, so
it needs to actually work, not just be a rare edge case.

---

## 2. User progress / state

Store in localStorage as a single JSON object:

```json
{
  "progress": {
    "reading_writing": {
      "information_and_ideas": { "tier": 1, "seen_ids": [] },
      "craft_and_structure": { "tier": 1, "seen_ids": [] },
      "expression_of_ideas": { "tier": 1, "seen_ids": [] },
      "standard_english_conventions": { "tier": 1, "seen_ids": [] }
    },
    "math": {
      "algebra": { "tier": 1, "seen_ids": [] },
      "advanced_math": { "tier": 1, "seen_ids": [] },
      "problem_solving_and_data_analysis": { "tier": 1, "seen_ids": [] },
      "geometry_and_trigonometry": { "tier": 1, "seen_ids": [] }
    }
  },
  "attempt_log": [
    { "question_id": "rw-m1-01", "correct": true, "time_seconds": 52, "timestamp": "..." }
  ]
}
```

All four sub-domains for a section share equal selection weight when the
user is just practicing "the section" broadly (see question flow below) —
don't let one domain dominate just because it has more questions in the
bank.

---

## 3. Question flow / difficulty algorithm

1. User picks a section (Reading & Writing or Math) from a start screen.
2. The app picks a **domain** within that section for the next question.
   For v1, cycle through the section's domains round-robin (or pick
   randomly, weighted equally) rather than letting the user pick a specific
   domain — keep the domain-picker UI out of scope for v1 unless it's
   trivial to add.
3. Within the chosen domain, look at that domain's current `tier` (starts
   at 1). Pick a random question where `domain` matches, `difficulty ===
   tier`, and `id` is not in `seen_ids`.
   - If no unseen question exists at that exact tier, fall back to the
     nearest tier that has an unseen question (try tier ±1, then whatever's
     left).
   - If the *entire* domain has been seen (no unseen questions at any
     tier), clear `seen_ids` for that domain (start a new "lap") and pick
     from the full pool again. Show a small one-time toast/message like
     "You've cycled through all available [domain] questions — starting a
     new round" when this happens.
4. Show the question. User answers.
5. On submit:
   - Record the attempt in `attempt_log` (id, correct/incorrect, time
     taken, timestamp).
   - Add the question id to that domain's `seen_ids`.
   - Update tier: correct → `min(tier + 1, 3)`, incorrect → `max(tier - 1,
     1)`.
   - Show correct/incorrect feedback, the explanation, and the timing
     comparison (see section 5).
6. User clicks "Next" to get another question (repeat from step 2, staying
   in the same section).
7. User can end the session at any time back to the start screen.

---

## 4. Bluebook-style layout

Reference the actual digital SAT Bluebook app's look as closely as
practical. Key elements, roughly in priority order (build top items first,
treat lower items as nice-to-have polish):

**Must have (v1):**
- Clean, minimal top bar: section name (e.g. "Reading and Writing") on the
  left, a simple question counter or progress indicator, timer display area
  (see section 5).
- For Reading & Writing questions with a `passage`: split layout — passage
  on the left half, question + answer choices on the right half, with a
  visible vertical divider between them (doesn't need to be
  draggable/resizable for v1, just present).
- For Reading & Writing questions without a passage (word-in-blank, notes
  synthesis, etc.) and all Math questions: centered single-column layout,
  no split pane.
- Answer choices shown as lettered options (A/B/C/D) in bordered boxes,
  similar to Bluebook's boxed-choice style — click to select, clear visual
  state for "selected" before submitting.
- A "Submit" or "Check answer" button; after submission, correct answer
  highlighted green, user's incorrect pick (if wrong) highlighted red or
  marked, explanation shown below.
- Clean sans-serif typography, generous whitespace, light gray/white color
  scheme — Bluebook is not flashy, don't over-design this.

**Nice to have (later pass, mention but don't block v1 on these):**
- "Mark for review" flag icon on each question (doesn't need to do
  anything functional yet, just visual fidelity).
- Answer choice strike-through / eliminator tool.
- Question navigator (small grid showing which questions in the session
  have been answered).

---

## 5. Pacing timer (not a countdown)

- Start a stopwatch when a question is displayed.
- Stop it when the user submits an answer.
- After submitting, show: "You: 47s · Target: ~71s" (or similar), using
  these target-pace numbers:
  - Reading & Writing: ~71 seconds/question
  - Math: ~95 seconds/question
- No countdown, no time pressure UI during the question itself — just the
  after-the-fact comparison. Store `time_seconds` in the attempt log (see
  section 2) so this can feed a future stats view.

---

## 6. Explanations

Every question in the bank has an `explanation` field. Always show it after
the user submits an answer, regardless of whether they got it right —
right or wrong, seeing the reasoning is part of the practice. Show it below
the answer-choice feedback, clearly separated (e.g. a labeled "Explanation"
section).

---

## 7. Explicitly out of scope for v1

Don't build these yet — flag them as "future" if you want, but don't spend
time on them now:
- Accounts / multi-user / server-side anything
- Full progress dashboard with charts (attempt_log is being recorded so
  this is possible later — just not now)
- Bookmarking questions
- Domain-specific practice selection UI (picking "just Algebra" vs. all of
  Math) — round-robin across domains is enough for v1
- Built-in calculator for Math
- Draggable passage/question divider
- Countdown timer / timed test mode

---

## 8. Suggested build order

1. Load `questions.json`, render a single hardcoded question with choices,
   no styling polish yet — confirm data flow works.
2. Add answer selection + submit + correct/incorrect feedback +
   explanation display.
3. Add localStorage progress tracking + the difficulty/tier algorithm +
   "seen" tracking + next-question selection logic.
4. Add the section picker start screen and the round-robin domain
   selection within a section.
5. Bluebook-style layout pass: split pane for passages, centered layout
   otherwise, top bar, answer choice styling.
6. Add the pacing stopwatch + post-answer time comparison.
7. Polish pass / nice-to-haves from section 4 if time allows.

Confirm with me after each numbered stage before moving to the next one.
