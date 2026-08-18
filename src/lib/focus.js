// Turns the persisted attempt log into the per-domain selection weights used
// by the question flow, and into plain-language labels for the summary screen.

import { SECTIONS } from './constants.js'
import { questionById } from './bank.js'
import { RECENT_WINDOW, domainWeight } from './selection.js'

/**
 * The most recent outcomes per domain within a section, newest first, as
 * booleans (true = correct). Skipped questions are excluded — a skip is
 * recorded but never scored, so it moves neither the tier nor the weighting.
 */
export function recentOutcomesByDomain(state, section, windowSize = RECENT_WINDOW) {
  const outcomes = {}
  for (const domain of SECTIONS[section].domains) outcomes[domain] = []

  // Walk backwards so we collect the newest attempts first, and stop adding to
  // a domain once its window is full.
  for (let i = state.attempt_log.length - 1; i >= 0; i--) {
    const entry = state.attempt_log[i]
    if (entry.skipped) continue

    const question = questionById(entry.question_id)
    if (!question || question.section !== section) continue

    const list = outcomes[question.domain]
    if (!list || list.length >= windowSize) continue
    list.push(entry.correct === true)
  }

  return outcomes
}

/** Current selection weight for every domain in a section. */
export function domainWeights(state, section) {
  const outcomes = recentOutcomesByDomain(state, section)
  const weights = {}
  for (const domain of SECTIONS[section].domains) {
    weights[domain] = domainWeight(outcomes[domain])
  }
  return weights
}

/**
 * Plain-language description of a weight, for the summary table. Thresholds sit
 * either side of the 2.0 no-data baseline so an untouched domain reads as
 * "Normal".
 */
export function focusLabel(weight) {
  if (weight >= 2.25) return 'More often'
  if (weight <= 1.75) return 'Less often'
  return 'Normal'
}
