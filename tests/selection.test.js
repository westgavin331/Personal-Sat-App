// Run with:  npm test
//
// Uses node:test + node:assert (both built in, nothing to install). The bank is
// read with fs rather than imported so this file runs under plain Node without
// Vite's JSON-import handling.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import {
  buildPools,
  chooseDomain,
  domainWeight,
  missRate,
  pickWeighted,
  selectFromPool,
  tierSearchOrder,
  updateTier,
} from '../src/lib/selection.js'
import { checkFreeResponse, isAnswerCorrect } from '../src/lib/answerCheck.js'
import { SECTIONS, SECTION_IDS } from '../src/lib/constants.js'

const BANK = JSON.parse(
  readFileSync(new URL('../src/data/questions.json', import.meta.url), 'utf8'),
)
const POOLS = buildPools(BANK)
const poolFor = (section, domain) => POOLS.get(`${section}/${domain}`) ?? []

// A deterministic stand-in for Math.random.
const seededRng = (seed = 1) => {
  let value = seed
  return () => {
    value = (value * 1103515245 + 12345) % 2147483648
    return value / 2147483648
  }
}
const alwaysFirst = () => 0

const q = (id, difficulty) => ({ id, difficulty, section: 's', domain: 'd' })

// --------------------------------------------------------------------------
// tier arithmetic
// --------------------------------------------------------------------------

test('tierSearchOrder prefers the current tier, then nearest, ties toward easier', () => {
  assert.deepEqual(tierSearchOrder(1), [1, 2, 3])
  assert.deepEqual(tierSearchOrder(2), [2, 1, 3])
  assert.deepEqual(tierSearchOrder(3), [3, 2, 1])
})

test('updateTier steps by one and clamps to 1..3', () => {
  assert.equal(updateTier(1, true), 2)
  assert.equal(updateTier(2, true), 3)
  assert.equal(updateTier(3, true), 3, 'cannot exceed 3')
  assert.equal(updateTier(3, false), 2)
  assert.equal(updateTier(1, false), 1, 'cannot drop below 1')
})

// --------------------------------------------------------------------------
// selectFromPool
// --------------------------------------------------------------------------

test('serves an unseen question at the requested tier when one exists', () => {
  const pool = [q('a', 1), q('b', 2), q('c', 3)]
  const result = selectFromPool({ pool, tier: 2, seenIds: [] }, alwaysFirst)
  assert.equal(result.question.id, 'b')
  assert.equal(result.tierUsed, 2)
  assert.equal(result.lapReset, false)
})

test('falls back to the nearest tier when the requested tier is exhausted', () => {
  const pool = [q('a', 1), q('b', 2), q('c', 3)]
  const result = selectFromPool({ pool, tier: 2, seenIds: ['b'] }, alwaysFirst)
  assert.equal(result.tierUsed, 1, 'tie between tier 1 and 3 resolves to easier')
  assert.equal(result.question.id, 'a')
  assert.equal(result.lapReset, false)
})

test('falls back across two tiers when neighbours are exhausted', () => {
  const pool = [q('a', 1), q('b', 2), q('c', 3)]
  const result = selectFromPool({ pool, tier: 3, seenIds: ['c', 'b'] }, alwaysFirst)
  assert.equal(result.tierUsed, 1)
  assert.equal(result.question.id, 'a')
})

test('signals a lap reset once every question has been seen', () => {
  const pool = [q('a', 1), q('b', 2)]
  const result = selectFromPool({ pool, tier: 1, seenIds: ['a', 'b'] }, alwaysFirst)
  assert.equal(result.lapReset, true)
  assert.ok(result.question, 'must still serve a question')
})

test('a lap reset does not immediately repeat the question just answered', () => {
  const pool = [q('a', 1), q('b', 1)]
  const result = selectFromPool(
    { pool, tier: 1, seenIds: ['a', 'b'], avoidId: 'a' },
    alwaysFirst,
  )
  assert.equal(result.question.id, 'b')
})

test('a single-question domain still serves that question rather than nothing', () => {
  const pool = [q('only', 2)]
  const result = selectFromPool(
    { pool, tier: 1, seenIds: ['only'], avoidId: 'only' },
    alwaysFirst,
  )
  assert.equal(result.question.id, 'only')
  assert.equal(result.lapReset, true)
})

test('an empty pool returns no question instead of throwing', () => {
  const result = selectFromPool({ pool: [], tier: 1, seenIds: [] })
  assert.equal(result.question, null)
})

// --------------------------------------------------------------------------
// against the real bank
// --------------------------------------------------------------------------

test('every section/domain in the spec has questions in the bank', () => {
  for (const sectionId of SECTION_IDS) {
    for (const domain of SECTIONS[sectionId].domains) {
      assert.ok(poolFor(sectionId, domain).length > 0, `${sectionId}/${domain} is empty`)
    }
  }
})

test('every domain serves a question at every tier, tier gaps included', () => {
  // Discovers gaps from the data rather than naming domains: which domains are
  // missing which tiers changes whenever the bank is added to, but the rule
  // does not — a missing tier must fall back, never come up empty.
  for (const sectionId of SECTION_IDS) {
    for (const domain of SECTIONS[sectionId].domains) {
      const pool = poolFor(sectionId, domain)

      for (const tier of [1, 2, 3]) {
        const result = selectFromPool({ pool, tier, seenIds: [] })
        const label = `${sectionId}/${domain} at tier ${tier}`

        assert.ok(result.question, `${label} served nothing`)
        assert.equal(result.lapReset, false, `${label} treated a tier gap as a lap`)

        if (pool.some((q) => q.difficulty === tier)) {
          assert.equal(result.tierUsed, tier, `${label} should serve its own tier`)
        } else {
          assert.notEqual(result.tierUsed, tier, `${label} should fall back to a neighbour`)
          assert.ok(
            Math.abs(result.tierUsed - tier) <= 2,
            `${label} fell back to an impossible tier`,
          )
        }
      }
    }
  }
})

test('exhausting a domain covers every question exactly once before lapping', () => {
  const section = 'reading_writing'
  const domain = 'craft_and_structure' // smallest domain: 7 questions
  const pool = poolFor(section, domain)
  const rng = seededRng(7)

  let seenIds = []
  let tier = 1
  let lapResets = 0

  for (let i = 0; i < pool.length; i++) {
    const result = selectFromPool({ pool, tier, seenIds }, rng)
    assert.ok(result.question, `ran dry at question ${i + 1}`)
    if (result.lapReset) lapResets++
    seenIds = [...seenIds, result.question.id]
    tier = updateTier(tier, i % 2 === 0)
  }

  assert.equal(lapResets, 0, 'should not lap before the domain is exhausted')
  assert.equal(new Set(seenIds).size, pool.length, 'every question served exactly once')

  // The next request has nothing unseen left, so it must lap.
  const lapping = selectFromPool({ pool, tier, seenIds }, rng)
  assert.equal(lapping.lapReset, true)
  assert.ok(lapping.question)
})

test('a long mixed session never fails to produce a question', () => {
  const rng = seededRng(99)
  for (const sectionId of SECTION_IDS) {
    const domains = SECTIONS[sectionId].domains
    const progress = Object.fromEntries(domains.map((d) => [d, { tier: 1, seen_ids: [] }]))
    let previousDomain = null

    for (let i = 0; i < 500; i++) {
      const step = chooseDomain(
        {
          domains,
          previousDomain,
          hasQuestions: (d) => poolFor(sectionId, d).length > 0,
        },
        rng,
      )
      previousDomain = step.domain
      const state = progress[step.domain]
      const result = selectFromPool(
        { pool: poolFor(sectionId, step.domain), tier: state.tier, seenIds: state.seen_ids },
        rng,
      )
      assert.ok(result.question, `${sectionId}/${step.domain} ran dry at iteration ${i}`)
      state.seen_ids = result.lapReset ? [result.question.id] : [...state.seen_ids, result.question.id]
      state.tier = updateTier(state.tier, rng() > 0.5)
    }
  }
})

// --------------------------------------------------------------------------
// domain weighting
// --------------------------------------------------------------------------

const round = (n) => Math.round(n * 100) / 100

test('missRate is smoothed so a single result cannot swing it to an extreme', () => {
  assert.equal(missRate([]), 0.5, 'no data sits at the neutral midpoint')
  assert.equal(round(missRate([false])), 0.67, 'one miss, not 1.0')
  assert.equal(round(missRate([true])), 0.33, 'one hit, not 0.0')
  assert.equal(round(missRate([false, false, false, false, false])), 0.86)
  assert.equal(round(missRate([true, true, true, true, true])), 0.14)
})

test('domainWeight stays within 1..3 and orders domains by recent misses', () => {
  const perfect = domainWeight([true, true, true, true, true])
  const untouched = domainWeight([])
  const struggling = domainWeight([false, false, false, false, false])

  assert.equal(round(untouched), 2, 'an untouched domain is the baseline')
  assert.equal(round(perfect), 1.29)
  assert.equal(round(struggling), 2.71)

  assert.ok(perfect > 1 && struggling < 3, 'weights never reach the endpoints')
  assert.ok(perfect < untouched && untouched < struggling)
  assert.ok(struggling / perfect > 2 && struggling / perfect < 2.2, 'about a 2x spread')
})

test('pickWeighted respects the weights', () => {
  const entries = [
    { key: 'a', weight: 1 },
    { key: 'b', weight: 3 },
  ]
  // Rolls land in [0,4): the first quarter picks 'a', the rest 'b'.
  assert.equal(pickWeighted(entries, () => 0).key, 'a')
  assert.equal(pickWeighted(entries, () => 0.2).key, 'a')
  assert.equal(pickWeighted(entries, () => 0.3).key, 'b')
  assert.equal(pickWeighted(entries, () => 0.99).key, 'b')
  assert.equal(pickWeighted([], () => 0), null)
})

test('all domains start equally weighted, so there is no early bias', () => {
  const domains = ['a', 'b', 'c', 'd']
  const { weights } = chooseDomain({ domains }, () => 0)
  assert.deepEqual(Object.values(weights).map(round), [2, 2, 2, 2])
})

test('the same domain is never served twice in a row', () => {
  const domains = ['a', 'b', 'c', 'd']
  const rng = seededRng(21)
  let previousDomain = null

  for (let i = 0; i < 300; i++) {
    const step = chooseDomain({ domains, previousDomain }, rng)
    assert.notEqual(step.domain, previousDomain, `repeated ${step.domain} at draw ${i}`)
    previousDomain = step.domain
  }
})

test('a domain being missed is served more often than one being answered well', () => {
  const domains = ['weak', 'strong', 'middling', 'untouched']
  const outcomesByDomain = {
    weak: [false, false, false, false, false],
    strong: [true, true, true, true, true],
    middling: [true, false, true, false, true],
    untouched: [],
  }

  const rng = seededRng(42)
  const counts = { weak: 0, strong: 0, middling: 0, untouched: 0 }
  let previousDomain = null

  for (let i = 0; i < 4000; i++) {
    const step = chooseDomain({ domains, outcomesByDomain, previousDomain }, rng)
    counts[step.domain]++
    previousDomain = step.domain
  }

  assert.ok(counts.weak > counts.middling, 'weak should outrank middling')
  assert.ok(counts.middling > counts.strong, 'middling should outrank strong')
  assert.ok(
    counts.weak / counts.strong > 1.5,
    `expected a clear gap, got weak=${counts.weak} strong=${counts.strong}`,
  )
  // The floor matters as much as the boost: nothing may starve.
  for (const domain of domains) {
    assert.ok(counts[domain] > 4000 * 0.1, `${domain} was starved (${counts[domain]})`)
  }
})

test('weighting still covers every domain in a real section', () => {
  const rng = seededRng(5)
  const domains = SECTIONS.math.domains
  const outcomesByDomain = { algebra: [false, false, false, false, false] }
  const seen = new Set()
  let previousDomain = null

  for (let i = 0; i < 200; i++) {
    const step = chooseDomain(
      {
        domains,
        outcomesByDomain,
        previousDomain,
        hasQuestions: (d) => poolFor('math', d).length > 0,
      },
      rng,
    )
    seen.add(step.domain)
    previousDomain = step.domain
  }

  assert.equal(seen.size, domains.length, 'every content area still appears')
})

test('a domain with no questions is never chosen', () => {
  const domains = ['a', 'empty', 'c']
  const rng = seededRng(8)
  for (let i = 0; i < 100; i++) {
    const step = chooseDomain({ domains, hasQuestions: (d) => d !== 'empty' }, rng)
    assert.notEqual(step.domain, 'empty')
  }
})

// --------------------------------------------------------------------------
// answer checking
// --------------------------------------------------------------------------

test('multiple choice compares the chosen letter', () => {
  const question = { choices: [{ id: 'A' }, { id: 'B' }], correct: 'B' }
  assert.equal(isAnswerCorrect(question, 'B'), true)
  assert.equal(isAnswerCorrect(question, 'A'), false)
  assert.equal(isAnswerCorrect(question, null), false)
})

test('free response accepts exact and whitespace-padded matches', () => {
  assert.equal(checkFreeResponse('9', '9'), true)
  assert.equal(checkFreeResponse('  9 ', '9'), true)
  assert.equal(checkFreeResponse('9.0', '9'), true)
  assert.equal(checkFreeResponse('8', '9'), false)
})

test('free response accepts equivalent fractions and decimals', () => {
  assert.equal(checkFreeResponse('1/5', '0.2'), true)
  assert.equal(checkFreeResponse('.2', '0.2'), true)
  assert.equal(checkFreeResponse('2/10', '0.2'), true)
  assert.equal(checkFreeResponse('15/17', '45/51'), true, 'reduced fraction')
  assert.equal(checkFreeResponse('45/51', '45/51'), true)
})

test('free response accepts truncated or rounded repeating decimals', () => {
  // 45/51 = 0.882352...  The real SAT accepts either form.
  assert.equal(checkFreeResponse('.882', '45/51'), true, 'truncated')
  assert.equal(checkFreeResponse('.8824', '45/51'), true, 'rounded')
  assert.equal(checkFreeResponse('0.88', '45/51'), false, 'too imprecise')
  assert.equal(checkFreeResponse('.9', '45/51'), false)
})

test('free response rejects blank and non-numeric input', () => {
  assert.equal(checkFreeResponse('', '9'), false)
  assert.equal(checkFreeResponse('   ', '9'), false)
  assert.equal(checkFreeResponse('nine', '9'), false)
  assert.equal(checkFreeResponse('1/0', '9'), false)
})

test("every question in the bank validates its own stated answer", () => {
  for (const question of BANK) {
    assert.equal(
      isAnswerCorrect(question, question.correct),
      true,
      `${question.id} does not accept its own correct answer (${question.correct})`,
    )
  }
})

test('no question in the bank accepts a blank answer', () => {
  for (const question of BANK) {
    assert.equal(isAnswerCorrect(question, ''), false, `${question.id} accepted blank`)
  }
})
