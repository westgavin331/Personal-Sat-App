// Binds the pure selection algorithm to the real question bank.
// This is the only module that imports questions.json.

import questions from '../data/questions.json'
import { buildPools, chooseDomain, selectFromPool } from './selection.js'

export const BANK = questions

const POOLS = buildPools(BANK)

export function poolFor(section, domain) {
  return POOLS.get(`${section}/${domain}`) ?? []
}

export function questionById(id) {
  return BANK.find((q) => q.id === id) ?? null
}

export function selectQuestion({ section, domain, tier, seenIds, avoidId, allowedTiers }, rng) {
  return selectFromPool(
    { pool: poolFor(section, domain), tier, seenIds, avoidId, allowedTiers },
    rng,
  )
}

export function pickDomain(
  { section, domains, outcomesByDomain, previousDomain, allowedTiers },
  rng,
) {
  // A domain only counts as available if it has questions at the difficulty
  // levels in play. Math has no hard Problem-Solving questions, for instance,
  // so a hard-only session must skip that domain rather than draw a blank.
  const hasQuestions = (domain) =>
    poolFor(section, domain).some(
      (question) =>
        !allowedTiers?.length || allowedTiers.includes(question.difficulty),
    )

  return chooseDomain({ domains, outcomesByDomain, previousDomain, hasQuestions }, rng)
}
