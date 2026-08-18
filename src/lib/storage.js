// localStorage persistence for progress + attempt log (spec section 2).
//
// Everything that reads stored data goes through hydrate(), which rebuilds a
// known-good shape from whatever it finds. A user editing localStorage by hand,
// a half-written value, or a state file from an older build should degrade to
// "start fresh" rather than crash the app on load.

import { SECTIONS, SECTION_IDS, TIERS } from './constants.js'

const STORAGE_KEY = 'sat-practice-app/v1'

const MIN_TIER = TIERS[0]
const MAX_TIER = TIERS[TIERS.length - 1]

export function emptyState() {
  const progress = {}
  for (const sectionId of SECTION_IDS) {
    progress[sectionId] = {}
    for (const domain of SECTIONS[sectionId].domains) {
      progress[sectionId][domain] = { tier: MIN_TIER, seen_ids: [] }
    }
  }
  return { progress, attempt_log: [] }
}

function clampTier(value) {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return MIN_TIER
  return Math.min(Math.max(n, MIN_TIER), MAX_TIER)
}

// Rebuild the canonical shape, keeping any recognisable values from `raw`.
function hydrate(raw) {
  const base = emptyState()
  if (!raw || typeof raw !== 'object') return base

  const rawProgress = raw.progress
  if (rawProgress && typeof rawProgress === 'object') {
    for (const sectionId of SECTION_IDS) {
      const rawSection = rawProgress[sectionId]
      if (!rawSection || typeof rawSection !== 'object') continue
      for (const domain of SECTIONS[sectionId].domains) {
        const rawDomain = rawSection[domain]
        if (!rawDomain || typeof rawDomain !== 'object') continue
        base.progress[sectionId][domain] = {
          tier: clampTier(rawDomain.tier),
          seen_ids: Array.isArray(rawDomain.seen_ids)
            ? rawDomain.seen_ids.filter((id) => typeof id === 'string')
            : [],
        }
      }
    }
  }

  if (Array.isArray(raw.attempt_log)) {
    base.attempt_log = raw.attempt_log.filter(
      (entry) => entry && typeof entry === 'object' && typeof entry.question_id === 'string',
    )
  }

  return base
}

export function loadState() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (!stored) return emptyState()
    return hydrate(JSON.parse(stored))
  } catch (err) {
    // Corrupt JSON, or localStorage blocked (private browsing / disabled
    // cookies). Practising without persistence beats a blank screen.
    console.warn('[sat] could not read saved progress, starting fresh:', err)
    return emptyState()
  }
}

export function saveState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch (err) {
    console.warn('[sat] could not save progress:', err)
    return false
  }
}

export function clearState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch (err) {
    console.warn('[sat] could not clear progress:', err)
  }
  return emptyState()
}
