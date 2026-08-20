import MathText from './MathText.jsx'

/**
 * Bluebook-style lettered answer choices.
 *
 * Three visual states before submitting: plain, selected, eliminated (struck
 * out via the eliminator tool). After submitting, the correct choice turns
 * green and a wrong selection turns red.
 */
export default function ChoiceList({
  choices,
  selected,
  eliminated,
  correctId,
  submitted,
  eliminatorOn,
  onSelect,
  onToggleEliminated,
}) {
  return (
    <ul className="choices">
      {choices.map((choice) => {
        const isSelected = selected === choice.id
        const isEliminated = eliminated.includes(choice.id)

        let stateClass = ''
        let tag = null
        if (submitted) {
          if (choice.id === correctId) {
            stateClass = 'is-correct'
            tag = 'Correct answer'
          } else if (isSelected) {
            stateClass = 'is-wrong'
            tag = 'Your answer'
          }
        } else if (isSelected) {
          stateClass = 'is-selected'
        }

        return (
          <li key={choice.id} className="choice-row">
            <button
              type="button"
              className={`choice ${stateClass} ${
                isEliminated && !submitted ? 'is-eliminated' : ''
              }`}
              disabled={submitted}
              aria-pressed={isSelected}
              onClick={() => onSelect(choice.id)}
            >
              <span className="choice__letter">{choice.id}</span>
              <span className="choice__text">
                <MathText text={choice.text} />
              </span>
              {tag && <span className="choice__tag">{tag}</span>}
            </button>

            {eliminatorOn && !submitted && (
              <button
                type="button"
                className={`strike ${isEliminated ? 'is-active' : ''}`}
                title={
                  isEliminated
                    ? `Restore choice ${choice.id}`
                    : `Cross out choice ${choice.id}`
                }
                aria-label={
                  isEliminated
                    ? `Restore choice ${choice.id}`
                    : `Cross out choice ${choice.id}`
                }
                onClick={() => onToggleEliminated(choice.id)}
              >
                {isEliminated ? '↺' : <s>{choice.id}</s>}
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
