// Derived numbers for the start screen and the end-of-session summary.
// Nothing here is persisted — it is all computed from attempt_log / the
// current session's history.
//
// Skipped questions are recorded but never scored: they are excluded from
// every accuracy and pacing figure, and reported separately.

import { SECTIONS } from './constants.js'
import { questionById } from './bank.js'
import { domainWeights, focusLabel } from './focus.js'

export function accuracy(correct, total) {
  return total === 0 ? null : Math.round((correct / total) * 100)
}

export function average(numbers) {
  if (numbers.length === 0) return null
  return Math.round(numbers.reduce((sum, n) => sum + n, 0) / numbers.length)
}

/** All-time totals for one section, from the persisted attempt log. */
export function lifetimeSectionStats(state, sectionId) {
  const entries = state.attempt_log.filter((entry) => {
    const question = questionById(entry.question_id)
    return question?.section === sectionId
  })
  const answered = entries.filter((entry) => !entry.skipped)
  const correct = answered.filter((entry) => entry.correct).length

  return {
    answered: answered.length,
    correct,
    skipped: entries.length - answered.length,
    accuracy: accuracy(correct, answered.length),
  }
}

/** Totals for the questions seen in the current session. */
export function sessionStats(history, targetSeconds) {
  const answered = history.filter((item) => !item.skipped)
  const correct = answered.filter((item) => item.correct).length
  const avgTime = average(answered.map((item) => item.timeSeconds))

  return {
    seen: history.length,
    answered: answered.length,
    correct,
    skipped: history.length - answered.length,
    accuracy: accuracy(correct, answered.length),
    avgTime,
    targetSeconds,
    paceDelta: avgTime === null ? null : avgTime - targetSeconds,
  }
}

/**
 * Per-domain rows for a section: how the session went, where the adaptive tier
 * ended up, and how often that domain is currently being served.
 */
export function domainBreakdown(state, sectionId, history) {
  const weights = domainWeights(state, sectionId)

  return SECTIONS[sectionId].domains.map((domain) => {
    const items = history.filter((item) => item.domain === domain)
    const answered = items.filter((item) => !item.skipped)
    const correct = answered.filter((item) => item.correct).length

    return {
      domain,
      seen: items.length,
      answered: answered.length,
      correct,
      skipped: items.length - answered.length,
      accuracy: accuracy(correct, answered.length),
      tier: state.progress[sectionId][domain].tier,
      seenCount: state.progress[sectionId][domain].seen_ids.length,
      weight: weights[domain],
      focus: focusLabel(weights[domain]),
    }
  })
}
