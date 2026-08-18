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

export function selectQuestion({ section, domain, tier, seenIds, avoidId }, rng) {
  return selectFromPool({ pool: poolFor(section, domain), tier, seenIds, avoidId }, rng)
}

export function pickDomain({ section, domains, outcomesByDomain, previousDomain }, rng) {
  return chooseDomain(
    {
      domains,
      outcomesByDomain,
      previousDomain,
      hasQuestions: (domain) => poolFor(section, domain).length > 0,
    },
    rng,
  )
}
