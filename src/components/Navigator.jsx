// Question navigator (spec section 4, "nice to have"): a read-only grid of the
// current session. Questions are served one at a time and there is no going
// back, so the cells are intentionally not clickable — this shows what has
// happened, it does not navigate.

function cellState(item) {
  if (item.skipped) return { className: 'navcell--skipped', label: 'skipped' }
  return item.correct
    ? { className: 'navcell--correct', label: 'correct' }
    : { className: 'navcell--wrong', label: 'incorrect' }
}

export default function Navigator({ history, currentFlagged, onClose }) {
  const total = history.length + 1
  const answered = history.filter((item) => !item.skipped)
  const skipped = history.length - answered.length

  return (
    <div className="navigator" role="dialog" aria-label="Session overview">
      <p className="navigator__title">This session</p>
      <p className="navigator__hint">
        {history.length === 0
          ? 'No questions answered yet.'
          : `${answered.filter((item) => item.correct).length} of ${answered.length} correct` +
            (skipped > 0 ? ` · ${skipped} skipped` : '')}
      </p>

      <div className="navigator__grid">
        {history.map((item, index) => {
          const state = cellState(item)
          return (
            <div
              key={index}
              className={`navcell ${state.className}`}
              title={`Question ${index + 1}: ${state.label}`}
            >
              {index + 1}
              {item.flagged && <span className="navcell__flag">🚩</span>}
            </div>
          )
        })}
        <div className="navcell navcell--current" title="Current question">
          {total}
          {currentFlagged && <span className="navcell__flag">🚩</span>}
        </div>
      </div>

      <div className="navigator__legend">
        <span className="lg-correct">Correct</span>
        <span className="lg-wrong">Incorrect</span>
        <span className="lg-skipped">Skipped</span>
        <span className="lg-current">Current</span>
      </div>

      <div style={{ textAlign: 'center', marginTop: 12 }}>
        <button type="button" className="btn--quiet" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  )
}
