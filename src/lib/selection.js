// The question-selection algorithm from spec section 3, as pure functions.
//
// This module deliberately does NOT import questions.json — it operates on
// whatever pool it is handed. src/lib/bank.js binds these to the real question
// bank for the app; tests/selection.test.js drives them with fixtures.
//
// Worth knowing about this particular question bank: tier gaps are NOT an edge
// case. Craft and Structure and Geometry and Trigonometry have zero tier-1
// questions, and every domain starts at tier 1 — so the nearest-tier fallback
// fires on the very first question in those domains. Algebra and
// Problem-Solving have zero tier-3 questions, so it fires again at the top of
// those. A normal code path, not a rare one.
//
// The `rng` parameter exists so tests can be deterministic; callers normally
// omit it and get Math.random.

import { TIERS } from './constants.js'

export function randomOf(list, rng = Math.random) {
  return list[Math.floor(rng() * list.length)]
}

/** Index a flat question list by `section/domain`. */
export function buildPools(bank) {
  const pools = new Map()
  for (const question of bank) {
    const key = `${question.section}/${question.domain}`
    let pool = pools.get(key)
    if (!pool) {
      pool = []
      pools.set(key, pool)
    }
    pool.push(question)
  }
  return pools
}

/**
 * Tiers ordered by distance from the current tier. Ties (tier 2 is equidistant
 * from 1 and 3) resolve toward the easier tier, so a user who is struggling
 * isn't bumped upward just because the bank has a gap.
 */
export function tierSearchOrder(tier) {
  return [...TIERS].sort((a, b) => {
    const distance = Math.abs(a - tier) - Math.abs(b - tier)
    return distance !== 0 ? distance : a - b
  })
}

/**
 * Pick the next question from one domain's pool.
 *
 * Returns { question, lapReset, tierUsed }:
 *  - `lapReset` true means every question in the domain had been seen, so the
 *    caller must clear that domain's seen_ids (a new lap) and surface the
 *    "cycled through all questions" notice.
 *  - `tierUsed` is the difficulty actually served, which differs from the
 *    requested tier whenever the nearest-tier fallback kicks in.
 */
export function selectFromPool(
  { pool, tier, seenIds = [], avoidId = null, allowedTiers = null },
  rng = Math.random,
) {
  if (!pool || pool.length === 0) {
    return { question: null, lapReset: false, tierUsed: null }
  }

  // Fixed-difficulty practice: narrow the pool before anything else, so the
  // nearest-tier fallback and the lap reset both operate inside the chosen
  // levels rather than escaping them.
  const scoped =
    allowedTiers && allowedTiers.length > 0
      ? pool.filter((q) => allowedTiers.includes(q.difficulty))
      : pool

  if (scoped.length === 0) {
    return { question: null, lapReset: false, tierUsed: null }
  }
  pool = scoped

  const seen = new Set(seenIds)
  let candidates = pool.filter((q) => !seen.has(q.id))
  let lapReset = false

  // Whole domain exhausted -> start a new lap over the full pool.
  if (candidates.length === 0) {
    lapReset = true
    candidates = pool
  }

  // Avoid repeating the question just answered (only reachable right after a
  // lap reset in a small domain), but never let this leave us with nothing.
  if (avoidId && candidates.length > 1) {
    const withoutLast = candidates.filter((q) => q.id !== avoidId)
    if (withoutLast.length > 0) candidates = withoutLast
  }

  const searchOrder =
    allowedTiers && allowedTiers.length > 0
      ? tierSearchOrder(tier).filter((t) => allowedTiers.includes(t))
      : tierSearchOrder(tier)

  for (const t of searchOrder) {
    const atTier = candidates.filter((q) => q.difficulty === t)
    if (atTier.length > 0) {
      return { question: randomOf(atTier, rng), lapReset, tierUsed: t }
    }
  }

  // Unreachable while every question's difficulty is 1..3, but if the data ever
  // carries an out-of-range difficulty we still serve something.
  const fallback = randomOf(candidates, rng)
  return { question: fallback, lapReset, tierUsed: fallback.difficulty }
}

// ---------------------------------------------------------------------------
// Domain weighting
//
// Replaces the spec's equal-weight round-robin: content areas you are missing
// more often come up more often. The signal is recent miss rate rather than the
// difficulty tier, because the tier already absorbs difficulty adaptation — a
// low tier means "we are serving easier questions here", not "you need more
// reps", so weighting by tier would over-serve an area you had already fixed.
// ---------------------------------------------------------------------------

/** How many recent attempts per domain feed the weighting. */
export const RECENT_WINDOW = 5

/** Weight of a domain with no attempt history, and the range endpoints. */
export const NEUTRAL_WEIGHT = 2
export const MIN_WEIGHT = 1
export const MAX_WEIGHT = 3

/**
 * Laplace-smoothed miss rate over recent outcomes (true = correct).
 *
 * The smoothing is what keeps this usable at small sample sizes: with no data
 * it returns 0.5, and a single wrong answer moves it to 0.67 rather than all
 * the way to 1.0. Without it, one early miss would triple a domain's frequency
 * off a single data point.
 */
export function missRate(outcomes) {
  const misses = outcomes.filter((correct) => !correct).length
  return (misses + 1) / (outcomes.length + 2)
}

/** Selection weight for a domain, in [1, 3]. Never zero, so nothing starves. */
export function domainWeight(outcomes) {
  return MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * missRate(outcomes)
}

/** Draw one entry from [{ key, weight }] proportionally to weight. */
export function pickWeighted(entries, rng = Math.random) {
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0)
  if (entries.length === 0 || total <= 0) return null

  let roll = rng() * total
  for (const entry of entries) {
    roll -= entry.weight
    if (roll < 0) return entry
  }
  return entries[entries.length - 1] // floating-point guard
}

/**
 * Choose the next domain, favouring the ones being missed most.
 *
 * The same domain is never served twice in a row while another is available:
 * weighted random alone clumps badly, and interleaving content areas is better
 * practice than streaking one.
 *
 * Returns the chosen domain plus every domain's weight, so the UI can explain
 * what it is doing.
 */
export function chooseDomain(
  { domains, outcomesByDomain = {}, previousDomain = null, hasQuestions = () => true },
  rng = Math.random,
) {
  const available = domains.filter(hasQuestions)
  if (available.length === 0) return { domain: null, weights: {} }

  const weights = {}
  for (const domain of available) {
    weights[domain] = domainWeight(outcomesByDomain[domain] ?? [])
  }

  const eligible =
    available.length > 1 && previousDomain
      ? available.filter((domain) => domain !== previousDomain)
      : available

  const picked = pickWeighted(
    eligible.map((domain) => ({ key: domain, weight: weights[domain] })),
    rng,
  )

  return { domain: picked?.key ?? eligible[0], weights }
}

export function updateTier(tier, wasCorrect) {
  return wasCorrect ? Math.min(tier + 1, 3) : Math.max(tier - 1, 1)
}
