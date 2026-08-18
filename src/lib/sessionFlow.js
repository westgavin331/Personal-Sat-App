// The session state machine (spec section 3, with later amendments), as pure
// transitions.
//
// Every function takes the persisted state + the current session and returns
// new ones; nothing mutates, nothing touches React or the DOM. App.jsx is a
// thin wrapper that calls these and stores the results, which keeps the
// adaptive logic testable end to end.
//
// `rng` and `now` are injectable so tests can be deterministic.

import { SECTIONS, domainLabel } from './constants.js'
import { pickDomain, selectQuestion } from './bank.js'
import { updateTier } from './selection.js'
import { isAnswerCorrect } from './answerCheck.js'
import { recentOutcomesByDomain } from './focus.js'

/** A completed question, as recorded in the session history. */
export function historyEntry(session) {
  return {
    questionId: session.current.question.id,
    domain: session.current.domain,
    difficulty: session.current.question.difficulty,
    correct: session.result.correct === true,
    skipped: session.result.skipped === true,
    timeSeconds: session.result.timeSeconds,
    flagged: session.flagged,
  }
}

function withDomainProgress(state, section, domain, changes) {
  return {
    ...state,
    progress: {
      ...state.progress,
      [section]: {
        ...state.progress[section],
        [domain]: { ...state.progress[section][domain], ...changes },
      },
    },
  }
}

function markSeen(seenIds, questionId) {
  return seenIds.includes(questionId) ? seenIds : [...seenIds, questionId]
}

function logAttempt(state, entry) {
  return { ...state, attempt_log: [...state.attempt_log, entry] }
}

/**
 * Choose the next domain (weighted by recent misses) and pick a question within
 * it at that domain's current tier.
 *
 * If the domain was exhausted, its seen list is cleared here (a new lap) and a
 * toast message is returned for the caller to display.
 */
export function drawNext({ state, session, rng = Math.random, now = Date.now, avoidId = null }) {
  const { domain, weights } = pickDomain(
    {
      section: session.section,
      domains: session.domains,
      outcomesByDomain: recentOutcomesByDomain(state, session.section),
      previousDomain: session.current?.domain ?? null,
    },
    rng,
  )

  const domainState = state.progress[session.section][domain]
  const pick = selectQuestion(
    {
      section: session.section,
      domain,
      tier: domainState.tier,
      seenIds: domainState.seen_ids,
      avoidId,
    },
    rng,
  )

  let nextState = state
  let toast = null
  if (pick.lapReset) {
    nextState = withDomainProgress(state, session.section, domain, { seen_ids: [] })
    toast = `You've cycled through all available ${domainLabel(
      domain,
    )} questions — starting a new round.`
  }

  return {
    state: nextState,
    toast,
    session: {
      ...session,
      current: {
        question: pick.question,
        domain,
        tierAsked: domainState.tier,
        tierUsed: pick.tierUsed,
      },
      weights,
      response: null,
      eliminated: [],
      flagged: false,
      submitted: false,
      result: null,
      navigatorOpen: false,
      startedAt: now(),
    },
  }
}

/** Start a fresh session in a section and draw its first question. */
export function beginSession({ state, section, rng = Math.random, now = Date.now }) {
  const session = {
    section,
    domains: SECTIONS[section].domains,
    history: [],
    eliminatorOn: false,
  }
  return drawNext({ state, session, rng, now })
}

/**
 * Score the current answer: record the attempt, mark the question seen, and
 * move that domain's tier up or down.
 */
export function submitAnswer({ state, session, now = Date.now }) {
  const { current, response, section } = session
  const correct = isAnswerCorrect(current.question, response)
  const timeSeconds = Math.round((now() - session.startedAt) / 1000)
  const domainState = state.progress[section][current.domain]

  const nextState = logAttempt(
    withDomainProgress(state, section, current.domain, {
      tier: updateTier(domainState.tier, correct),
      seen_ids: markSeen(domainState.seen_ids, current.question.id),
    }),
    {
      question_id: current.question.id,
      correct,
      skipped: false,
      time_seconds: timeSeconds,
      timestamp: new Date(now()).toISOString(),
    },
  )

  return {
    state: nextState,
    session: { ...session, submitted: true, result: { correct, skipped: false, timeSeconds } },
  }
}

/**
 * Skip without answering. The question counts as seen so it does not reappear
 * immediately, but the tier does not move in either direction and the attempt
 * is logged with `correct: null` so no accuracy figure ever counts it.
 *
 * The correct answer and explanation are still revealed — a skip is usually the
 * moment the explanation is most useful.
 */
export function skipQuestion({ state, session, now = Date.now }) {
  const { current, section } = session
  const timeSeconds = Math.round((now() - session.startedAt) / 1000)
  const domainState = state.progress[section][current.domain]

  const nextState = logAttempt(
    withDomainProgress(state, section, current.domain, {
      tier: domainState.tier, // deliberately unchanged
      seen_ids: markSeen(domainState.seen_ids, current.question.id),
    }),
    {
      question_id: current.question.id,
      correct: null,
      skipped: true,
      time_seconds: timeSeconds,
      timestamp: new Date(now()).toISOString(),
    },
  )

  return {
    state: nextState,
    session: {
      ...session,
      submitted: true,
      result: { correct: null, skipped: true, timeSeconds },
    },
  }
}

/** Commit the answered question to history and draw the next one. */
export function advance({ state, session, rng = Math.random, now = Date.now }) {
  return drawNext({
    state,
    session: { ...session, history: [...session.history, historyEntry(session)] },
    rng,
    now,
    avoidId: session.current.question.id,
  })
}

/**
 * History for the summary screen. If the question on screen was answered but
 * not advanced past, include it — without writing it into session.history,
 * which would double-count it if the user resumes and presses Next.
 */
export function historyForSummary(session) {
  return session.submitted && session.result
    ? [...session.history, historyEntry(session)]
    : session.history
}
