import MathText from './MathText.jsx'

// Student-produced response entry (questions where `choices` is null).

export default function FreeResponse({ value, submitted, isCorrect, correctAnswer, onChange, onSubmit }) {
  const stateClass = submitted ? (isCorrect ? 'is-correct' : 'is-wrong') : ''

  return (
    <div className="freeresponse">
      <label>
        <span className="feedback__label" style={{ display: 'block' }}>
          Your answer
        </span>
        <input
          className={`freeresponse__input ${stateClass}`}
          type="text"
          inputMode="text"
          autoComplete="off"
          value={value}
          disabled={submitted}
          placeholder="e.g. 9, 0.2, 45/51"
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !submitted && value.trim()) onSubmit()
          }}
        />
      </label>
      {submitted && !isCorrect ? (
        <p className="freeresponse__hint">
          Correct answer: <strong><MathText text={correctAnswer} /></strong>
        </p>
      ) : (
        !submitted && (
          <p className="freeresponse__hint">
            Fractions and equivalent decimals are both accepted.
          </p>
        )
      )}
    </div>
  )
}
