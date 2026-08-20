import { useState } from 'react'
import { SECTIONS, SECTION_IDS, TIER_LABELS, TIERS } from '../lib/constants.js'
import { poolFor } from '../lib/bank.js'
import { lifetimeSectionStats } from '../lib/stats.js'

export default function StartScreen({ state, onStart, onReset }) {
  // Inline two-step confirm rather than window.confirm: a native modal would
  // block the page, and this keeps the interaction in the app's own styling.
  const [confirmingReset, setConfirmingReset] = useState(false)

  // Empty = adaptive (the difficulty tracks your performance); otherwise only
  // the chosen levels are served and the adaptive tier is left alone.
  const [difficulties, setDifficulties] = useState([])

  const toggleDifficulty = (tier) =>
    setDifficulties((prev) =>
      prev.includes(tier) ? prev.filter((t) => t !== tier) : [...prev, tier].sort(),
    )

  return (
    <div className="screen">
      <div className="screen__inner">
        <p className="screen__eyebrow">SAT Practice</p>
        <h1 className="screen__title">Choose a section to practise</h1>
        <p className="screen__lede">
          Questions are served one at a time and get harder or easier based on how
          you do in each content area. Your progress is saved in this browser.
        </p>

        <div className="sectioncards">
          {SECTION_IDS.map((sectionId) => {
            const section = SECTIONS[sectionId]
            const bankCount = section.domains.reduce(
              (total, domain) => total + poolFor(sectionId, domain).length,
              0,
            )
            const stats = lifetimeSectionStats(state, sectionId)

            return (
              <button
                key={sectionId}
                type="button"
                className="sectioncard"
                onClick={() => onStart(sectionId, difficulties)}
              >
                <div className="sectioncard__name">{section.label}</div>
                <div className="sectioncard__meta">
                  {bankCount} questions · target ~{section.targetSeconds}s each
                </div>
                <div className="sectioncard__stats">
                  {stats.answered === 0
                    ? 'Not started yet'
                    : `${stats.answered} answered · ${stats.accuracy}% correct`}
                </div>
              </button>
            )
          })}
        </div>

        <div className="panel">
          <p className="panel__title">Difficulty</p>
          <div className="difficulty">
            <button
              type="button"
              className={`chip ${difficulties.length === 0 ? 'is-on' : ''}`}
              aria-pressed={difficulties.length === 0}
              onClick={() => setDifficulties([])}
            >
              Adaptive
            </button>
            {TIERS.map((tier) => (
              <button
                key={tier}
                type="button"
                className={`chip ${difficulties.includes(tier) ? 'is-on' : ''}`}
                aria-pressed={difficulties.includes(tier)}
                onClick={() => toggleDifficulty(tier)}
              >
                {TIER_LABELS[tier]}
              </button>
            ))}
          </div>
          <p className="difficulty__hint">
            {difficulties.length === 0
              ? 'Adaptive: questions get harder when you answer correctly and easier when you miss.'
              : `Only ${difficulties
                  .map((tier) => TIER_LABELS[tier].toLowerCase())
                  .join(' and ')} questions. Your adaptive level stays where it is.`}
          </p>
        </div>

        <div className="panel">
          <p className="panel__title">Saved progress</p>
          <p style={{ margin: '0 0 14px', fontSize: 14, color: 'var(--muted)' }}>
            {state.attempt_log.length === 0
              ? 'No questions answered yet.'
              : `${state.attempt_log.length} questions answered in total.`}
          </p>
          {confirmingReset ? (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 14 }}>
                Erase all progress, difficulty levels and history?
              </span>
              <button
                type="button"
                className="btn btn--ghost btn--danger"
                onClick={() => {
                  onReset()
                  setConfirmingReset(false)
                }}
              >
                Yes, erase it
              </button>
              <button
                type="button"
                className="btn--quiet"
                onClick={() => setConfirmingReset(false)}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn--ghost"
              disabled={state.attempt_log.length === 0}
              onClick={() => setConfirmingReset(true)}
            >
              Reset progress
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
