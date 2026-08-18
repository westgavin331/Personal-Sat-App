import { domainLabel, sectionLabel } from '../lib/constants.js'

/**
 * Top bar: section name, pacing area, tools, session controls.
 *
 * The pacing slot deliberately shows no running clock while the question is
 * open — spec section 5 rules out time-pressure UI during the question, so it
 * carries only the static target until an answer is submitted, then the
 * comparison.
 */
export default function TopBar({
  section,
  domain,
  result,
  targetSeconds,
  showCalculator,
  calculatorOpen,
  onToggleCalculator,
  onEnd,
}) {
  return (
    <header className="topbar">
      <div>
        <div className="topbar__section">{sectionLabel(section)}</div>
        {domain && <div className="topbar__domain">{domainLabel(domain)}</div>}
      </div>

      <div className="topbar__center">
        {result ? (
          <>
            You: <strong>{result.timeSeconds}s</strong> · Target: ~{targetSeconds}s
          </>
        ) : (
          <>Target pace ~{targetSeconds}s per question</>
        )}
      </div>

      <div className="topbar__right">
        {showCalculator && (
          <button
            type="button"
            className={`tool ${calculatorOpen ? 'is-active' : ''}`}
            onClick={onToggleCalculator}
            aria-pressed={calculatorOpen}
          >
            <span className="tool__icon">🖩</span>
            Calculator
          </button>
        )}
        <button type="button" className="btn--quiet" onClick={onEnd}>
          End session
        </button>
      </div>
    </header>
  )
}
