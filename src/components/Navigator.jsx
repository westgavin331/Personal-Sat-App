// Question navigator: a grid of the current session. Cells are clickable now
// that the session supports going back — clicking one reviews that answered
// question, and the last cell returns to the live one.

function cellState(item) {
  if (item.skipped) return { className: 'navcell--skipped', label: 'skipped' }
  return item.correct
    ? { className: 'navcell--correct', label: 'correct' }
    : { className: 'navcell--wrong', label: 'incorrect' }
}

export default function Navigator({ history, currentFlagged, viewIndex, onJump, onClose }) {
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
            <button
              type="button"
              key={index}
              className={`navcell navcell--link ${state.className} ${
                viewIndex === index ? 'navcell--viewing' : ''
              }`}
              title={`Question ${index + 1}: ${state.label} — click to review`}
              onClick={() => onJump(index)}
            >
              {index + 1}
              {item.flagged && <span className="navcell__flag">🚩</span>}
            </button>
          )
        })}
        <button
          type="button"
          className={`navcell navcell--link navcell--current ${
            viewIndex === null ? 'navcell--viewing' : ''
          }`}
          title="Current question"
          onClick={() => onJump(null)}
        >
          {total}
          {currentFlagged && <span className="navcell__flag">🚩</span>}
        </button>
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
