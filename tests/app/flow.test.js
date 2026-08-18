// End-to-end checks of the question flow (spec section 3): picking, scoring,
// tier movement, seen-tracking and the exhausted-domain lap.
//
// These drive lib/sessionFlow.js exactly as App.jsx does, so they cover the
// real adaptive behaviour rather than its individual pieces.
//
// Run with:  npm run test:app

import test from 'node:test'
import assert from 'node:assert/strict'

import {
  advance,
  beginSession,
  drawNext,
  historyForSummary,
  skipQuestion,
  submitAnswer,
} from '../../src/lib/sessionFlow.js'
import { emptyState } from '../../src/lib/storage.js'
import { poolFor } from '../../src/lib/bank.js'
import { SECTIONS } from '../../src/lib/constants.js'
import { domainWeights } from '../../src/lib/focus.js'
import { sessionStats } from '../../src/lib/stats.js'

const seededRng = (seed = 1) => {
  let value = seed
  return () => {
    value = (value * 1103515245 + 12345) % 2147483648
    return value / 2147483648
  }
}

/** A clock that advances a fixed number of seconds on each read. */
const fakeClock = (stepSeconds = 40) => {
  let t = 1_700_000_000_000
  return () => {
    const current = t
    t += stepSeconds * 1000
    return current
  }
}

/** Pin the session to one domain so domain selection always returns it. */
function singleDomainSession(section, domain) {
  return { section, domains: [domain], history: [], eliminatorOn: false }
}

const answerWith = (session, correct) => ({
  ...session,
  response: correct
    ? session.current.question.correct
    : session.current.question.choices
      ? session.current.question.choices.find((c) => c.id !== session.current.question.correct).id
      : 'definitely-wrong',
})

/** Answer the current question and move to the next. */
function answerAndAdvance({ state, session, correct, rng, now }) {
  const submitted = submitAnswer({ state, session: answerWith(session, correct), now })
  return advance({ state: submitted.state, session: submitted.session, rng, now })
}

// --------------------------------------------------------------------------

test('beginSession serves a first question with an empty history', () => {
  const started = beginSession({ state: emptyState(), section: 'math', rng: seededRng(1), now: fakeClock() })
  assert.ok(started.session.current.question)
  assert.equal(started.session.current.question.section, 'math')
  assert.deepEqual(started.session.history, [])
  assert.equal(started.session.submitted, false)
  assert.equal(started.toast, null)
})

test('a correct answer records the attempt, marks the question seen and raises the tier', () => {
  const rng = seededRng(2)
  const now = fakeClock(52)
  const started = beginSession({ state: emptyState(), section: 'math', rng, now })
  const domain = started.session.current.domain
  const questionId = started.session.current.question.id

  const after = submitAnswer({
    state: started.state,
    session: answerWith(started.session, true),
    now,
  })

  assert.equal(after.session.result.correct, true)
  assert.equal(after.session.result.timeSeconds, 52, 'time comes from the stopwatch')

  const progress = after.state.progress.math[domain]
  assert.deepEqual(progress.seen_ids, [questionId])
  assert.equal(progress.tier, 2, 'tier goes up after a correct answer')

  assert.equal(after.state.attempt_log.length, 1)
  assert.deepEqual(
    { ...after.state.attempt_log[0], timestamp: 'x' },
    { question_id: questionId, correct: true, skipped: false, time_seconds: 52, timestamp: 'x' },
  )
  assert.match(after.state.attempt_log[0].timestamp, /^\d{4}-\d{2}-\d{2}T/)
})

test('a wrong answer lowers the tier but never below 1', () => {
  const rng = seededRng(3)
  const now = fakeClock()
  let state = emptyState()
  let session = drawNext({ state, session: singleDomainSession('math', 'algebra'), rng, now }).session

  for (let i = 0; i < 3; i++) {
    const step = answerAndAdvance({ state, session, correct: false, rng, now })
    state = step.state
    session = step.session
  }

  assert.equal(state.progress.math.algebra.tier, 1)
})

test('correct answers walk the tier up to 3 and hold it there', () => {
  const rng = seededRng(4)
  const now = fakeClock()
  let state = emptyState()
  let session = drawNext({
    state,
    session: singleDomainSession('reading_writing', 'expression_of_ideas'),
    rng,
    now,
  }).session

  const tiers = []
  for (let i = 0; i < 5; i++) {
    tiers.push(session.current.question.difficulty)
    const step = answerAndAdvance({ state, session, correct: true, rng, now })
    state = step.state
    session = step.session
  }

  assert.equal(state.progress.reading_writing.expression_of_ideas.tier, 3)
  // This domain has questions at all three tiers, so the served difficulty must
  // actually climb rather than the tier moving on paper only.
  assert.equal(tiers[0], 1)
  assert.equal(tiers[1], 2)
  assert.equal(tiers[2], 3)
  assert.equal(tiers[3], 3)
})

test('difficulty comes back down after a wrong answer', () => {
  const rng = seededRng(5)
  const now = fakeClock()
  let state = emptyState()
  let session = drawNext({
    state,
    session: singleDomainSession('reading_writing', 'expression_of_ideas'),
    rng,
    now,
  }).session

  // Two right to reach tier 3...
  for (let i = 0; i < 2; i++) {
    const step = answerAndAdvance({ state, session, correct: true, rng, now })
    state = step.state
    session = step.session
  }
  assert.equal(session.current.question.difficulty, 3)

  // ...then one wrong should serve an easier question next.
  const step = answerAndAdvance({ state, session, correct: false, rng, now })
  assert.equal(step.state.progress.reading_writing.expression_of_ideas.tier, 2)
  assert.equal(step.session.current.question.difficulty, 2)
})

test('a question is never repeated until the domain has been exhausted', () => {
  const rng = seededRng(6)
  const now = fakeClock()
  const domain = 'craft_and_structure'
  const poolSize = poolFor('reading_writing', domain).length

  let state = emptyState()
  let session = drawNext({
    state,
    session: singleDomainSession('reading_writing', domain),
    rng,
    now,
  }).session

  const servedIds = []
  let lapToasts = 0

  for (let i = 0; i < poolSize; i++) {
    servedIds.push(session.current.question.id)
    const step = answerAndAdvance({ state, session, correct: i % 3 === 0, rng, now })
    if (step.toast) lapToasts++
    state = step.state
    session = step.session
  }

  assert.equal(new Set(servedIds).size, poolSize, 'every question served exactly once')
  assert.equal(lapToasts, 1, 'the lap notice appears exactly once, on the wrap-around')

  // The lap cleared the seen list. The question now on screen is not yet
  // "seen" — questions are marked seen when answered, not when displayed.
  assert.equal(state.progress.reading_writing[domain].seen_ids.length, 0)

  const afterFirstOfNewLap = submitAnswer({
    state,
    session: answerWith(session, true),
    now,
  })
  assert.deepEqual(afterFirstOfNewLap.state.progress.reading_writing[domain].seen_ids, [
    session.current.question.id,
  ])
})

test('the lap notice names the domain', () => {
  const rng = seededRng(7)
  const now = fakeClock()
  const domain = 'geometry_and_trigonometry'
  const poolSize = poolFor('math', domain).length

  let state = emptyState()
  let session = drawNext({ state, session: singleDomainSession('math', domain), rng, now }).session
  let toast = null

  for (let i = 0; i < poolSize; i++) {
    const step = answerAndAdvance({ state, session, correct: true, rng, now })
    toast = step.toast ?? toast
    state = step.state
    session = step.session
  }

  assert.ok(toast, 'expected a lap notice after exhausting the domain')
  assert.match(toast, /Geometry and Trigonometry/)
  assert.match(toast, /starting a new round/)
})

test('a long session across a whole section stays consistent', () => {
  const rng = seededRng(8)
  const now = fakeClock(65)
  let state = emptyState()
  let started = beginSession({ state, section: 'reading_writing', rng, now })
  state = started.state
  let session = started.session

  const answers = 120
  for (let i = 0; i < answers; i++) {
    assert.ok(session.current.question, `ran dry at question ${i + 1}`)
    assert.equal(session.current.question.section, 'reading_writing')
    const step = answerAndAdvance({ state, session, correct: i % 3 !== 0, rng, now })
    state = step.state
    session = step.session
  }

  assert.equal(state.attempt_log.length, answers, 'every answer is logged')
  assert.equal(session.history.length, answers)

  for (const domain of SECTIONS.reading_writing.domains) {
    const progress = state.progress.reading_writing[domain]
    assert.ok(progress.tier >= 1 && progress.tier <= 3, `${domain} tier out of range`)
    assert.ok(
      progress.seen_ids.length <= poolFor('reading_writing', domain).length,
      `${domain} seen_ids grew past its pool`,
    )
    assert.equal(new Set(progress.seen_ids).size, progress.seen_ids.length, 'no duplicate seen ids')
  }
})

test('domain selection covers the whole section and never repeats back to back', () => {
  const rng = seededRng(9)
  const now = fakeClock()
  let state = emptyState()
  const started = beginSession({ state, section: 'math', rng, now })
  state = started.state
  let session = started.session

  const counts = {}
  const order = []
  for (let i = 0; i < 60; i++) {
    counts[session.current.domain] = (counts[session.current.domain] ?? 0) + 1
    order.push(session.current.domain)
    const step = answerAndAdvance({ state, session, correct: true, rng, now })
    state = step.state
    session = step.session
  }

  assert.equal(Object.keys(counts).length, 4, 'every content area appears')
  for (let i = 1; i < order.length; i++) {
    assert.notEqual(order[i], order[i - 1], `same domain twice in a row at ${i}`)
  }
  // Answering everything correctly keeps the weights near each other, so the
  // spread should stay modest rather than collapsing onto one area.
  const tally = Object.values(counts)
  assert.ok(Math.max(...tally) / Math.min(...tally) < 2.5, `lopsided: ${tally}`)
})

test('missing one content area makes it come up more often than the rest', () => {
  const rng = seededRng(31)
  const now = fakeClock()
  let state = emptyState()
  const started = beginSession({ state, section: 'math', rng, now })
  state = started.state
  let session = started.session

  const weakDomain = 'algebra'
  const counts = {}

  for (let i = 0; i < 200; i++) {
    const domain = session.current.domain
    counts[domain] = (counts[domain] ?? 0) + 1
    // Always wrong in the weak domain, always right everywhere else.
    const step = answerAndAdvance({
      state,
      session,
      correct: domain !== weakDomain,
      rng,
      now,
    })
    state = step.state
    session = step.session
  }

  const others = Object.entries(counts).filter(([domain]) => domain !== weakDomain)
  for (const [domain, count] of others) {
    assert.ok(
      counts[weakDomain] > count,
      `${weakDomain} (${counts[weakDomain]}) should beat ${domain} (${count})`,
    )
    assert.ok(count > 200 * 0.1, `${domain} was starved (${count})`)
  }
})

test('free-response answers are scored with numeric equivalence', () => {
  const now = fakeClock()
  const state = emptyState()
  const domain = 'problem_solving_and_data_analysis'
  const drawn = drawNext({ state, session: singleDomainSession('math', domain), rng: seededRng(10), now })

  // Score a known free-response question directly through the flow.
  const freeQuestion = poolFor('math', 'advanced_math')
    .concat(poolFor('math', domain))
    .find((q) => !q.choices && q.correct === '0.2')

  if (!freeQuestion) return // bank changed; nothing to assert

  const session = {
    ...drawn.session,
    current: { ...drawn.session.current, question: freeQuestion, domain },
    response: '1/5',
  }
  const result = submitAnswer({ state, session, now })
  assert.equal(result.session.result.correct, true, '1/5 should be accepted for 0.2')
})

test('historyForSummary includes an answered-but-not-advanced question exactly once', () => {
  const rng = seededRng(11)
  const now = fakeClock()
  const started = beginSession({ state: emptyState(), section: 'math', rng, now })

  assert.equal(historyForSummary(started.session).length, 0, 'unanswered question is not counted')

  const submitted = submitAnswer({
    state: started.state,
    session: answerWith(started.session, true),
    now,
  })
  assert.equal(historyForSummary(submitted.session).length, 1)
  assert.equal(submitted.session.history.length, 0, 'session history itself is untouched')

  // Resuming and pressing Next must not count it a second time.
  const advanced = advance({ state: submitted.state, session: submitted.session, rng, now })
  assert.equal(advanced.session.history.length, 1)
  assert.equal(historyForSummary(advanced.session).length, 1)
})

// --------------------------------------------------------------------------
// skipping
// --------------------------------------------------------------------------

test('skipping leaves the tier alone but marks the question seen', () => {
  const rng = seededRng(13)
  const now = fakeClock(30)
  const state = emptyState()
  const drawn = drawNext({
    state,
    session: singleDomainSession('reading_writing', 'expression_of_ideas'),
    rng,
    now,
  })

  const tierBefore = drawn.state.progress.reading_writing.expression_of_ideas.tier
  const skipped = skipQuestion({ state: drawn.state, session: drawn.session, now })
  const progress = skipped.state.progress.reading_writing.expression_of_ideas

  assert.equal(progress.tier, tierBefore, 'tier must not move on a skip')
  assert.deepEqual(progress.seen_ids, [drawn.session.current.question.id])
  assert.equal(skipped.session.result.skipped, true)
  assert.equal(skipped.session.result.correct, null, 'a skip is not a miss')
  assert.equal(skipped.session.submitted, true, 'the explanation is revealed')
})

test('a skip is logged with a marker and never counted as wrong', () => {
  const rng = seededRng(14)
  const now = fakeClock(30)
  const started = beginSession({ state: emptyState(), section: 'math', rng, now })
  const skipped = skipQuestion({ state: started.state, session: started.session, now })

  assert.equal(skipped.state.attempt_log.length, 1)
  const entry = skipped.state.attempt_log[0]
  assert.equal(entry.skipped, true)
  assert.equal(entry.correct, null)
  assert.equal(entry.time_seconds, 30)
})

test('skipping never moves the tier in either direction, however often it happens', () => {
  const rng = seededRng(15)
  const now = fakeClock()
  let state = emptyState()
  let session = drawNext({
    state,
    session: singleDomainSession('math', 'advanced_math'),
    rng,
    now,
  }).session

  for (let i = 0; i < 6; i++) {
    const skipped = skipQuestion({ state, session, now })
    const step = advance({ state: skipped.state, session: skipped.session, rng, now })
    state = step.state
    session = step.session
    assert.equal(state.progress.math.advanced_math.tier, 1, `tier moved on skip ${i + 1}`)
  }
})

test('skipped questions do not feed the domain weighting', () => {
  const rng = seededRng(16)
  const now = fakeClock()
  let state = emptyState()
  let session = drawNext({
    state,
    session: singleDomainSession('math', 'algebra'),
    rng,
    now,
  }).session

  // Skip several algebra questions; the weighting must stay at the no-data
  // baseline rather than treating skips as misses.
  for (let i = 0; i < 4; i++) {
    const skipped = skipQuestion({ state, session, now })
    const step = advance({ state: skipped.state, session: skipped.session, rng, now })
    state = step.state
    session = step.session
  }

  const { algebra } = domainWeights(state, 'math')
  assert.equal(Math.round(algebra * 100) / 100, 2, 'skips leave the weight neutral')
})

test('a skipped question is not served again straight away', () => {
  const rng = seededRng(17)
  const now = fakeClock()
  const state = emptyState()
  const drawn = drawNext({
    state,
    session: singleDomainSession('reading_writing', 'information_and_ideas'),
    rng,
    now,
  })
  const skippedId = drawn.session.current.question.id

  const skipped = skipQuestion({ state: drawn.state, session: drawn.session, now })
  const step = advance({ state: skipped.state, session: skipped.session, rng, now })

  assert.notEqual(step.session.current.question.id, skippedId)
})

test('the summary counts skips separately from right and wrong', () => {
  const rng = seededRng(18)
  const now = fakeClock()
  let state = emptyState()
  let session = drawNext({
    state,
    session: singleDomainSession('reading_writing', 'expression_of_ideas'),
    rng,
    now,
  }).session

  // One correct, one wrong, one skipped.
  let step = answerAndAdvance({ state, session, correct: true, rng, now })
  state = step.state
  session = step.session

  step = answerAndAdvance({ state, session, correct: false, rng, now })
  state = step.state
  session = step.session

  const skipped = skipQuestion({ state, session, now })
  const history = historyForSummary(skipped.session)

  assert.equal(history.length, 3)
  const stats = sessionStats(history, 71)
  assert.equal(stats.seen, 3)
  assert.equal(stats.answered, 2, 'the skip is excluded from the scored total')
  assert.equal(stats.correct, 1)
  assert.equal(stats.skipped, 1)
  assert.equal(stats.accuracy, 50, 'accuracy is 1 of 2, not 1 of 3')
})

test('flags and eliminations reset on the next question', () => {
  const rng = seededRng(12)
  const now = fakeClock()
  const started = beginSession({ state: emptyState(), section: 'reading_writing', rng, now })
  const session = {
    ...answerWith(started.session, true),
    flagged: true,
    eliminated: ['A'],
    eliminatorOn: true,
  }
  const submitted = submitAnswer({ state: started.state, session, now })
  const advanced = advance({ state: submitted.state, session: submitted.session, rng, now })

  assert.equal(advanced.session.flagged, false)
  assert.deepEqual(advanced.session.eliminated, [])
  assert.equal(advanced.session.response, null)
  assert.equal(advanced.session.eliminatorOn, true, 'the tool itself stays switched on')
  assert.equal(advanced.session.history[0].flagged, true, 'the flag is kept in history')
})
