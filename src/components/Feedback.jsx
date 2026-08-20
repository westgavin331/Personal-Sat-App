import MathText from './MathText.jsx'
import ParagraphText from './ParagraphText.jsx'

/**
 * Build the "why not" rows in choice order (A, B, C, D) rather than whatever
 * order the object happens to carry, skipping the correct answer.
 *
 * Free-response questions have `wrong_explanations: null` and produce no rows,
 * which is what removes the section for them.
 */
function wrongChoiceRows(question, response) {
  const reasons = question.wrong_explanations
  if (!question.choices || !reasons) return []

  return question.choices
    .filter((choice) => choice.id !== question.correct)
    .map((choice) => ({
      id: choice.id,
      text: reasons[choice.id],
      wasPicked: response === choice.id,
    }))
    .filter((row) => typeof row.text === 'string' && row.text.trim().length > 0)
}

/**
 * Post-submission panel: verdict, pacing comparison, explanation, and why each
 * wrong choice is wrong.
 *
 * The explanations show on every question — right, wrong or skipped (spec
 * section 6) — and every wrong choice is explained regardless of which one was
 * picked, so the full picture is always visible. A skip is reported neutrally
 * rather than as a miss, because it does not count against you.
 */
export default function Feedback({
  question,
  response,
  isCorrect,
  skipped,
  timeSeconds,
  targetSeconds,
}) {
  const delta = timeSeconds - targetSeconds
  const paceNote = delta <= -10 ? 'ahead of pace' : delta >= 10 ? 'over pace' : 'on pace'

  const verdictClass = skipped ? 'is-skipped' : isCorrect ? 'is-correct' : 'is-wrong'
  const verdict = skipped ? 'Skipped' : isCorrect ? 'Correct' : 'Incorrect'

  const wrongRows = wrongChoiceRows(question, response)

  return (
    <section className="feedback">
      <div className={`feedback__verdict ${verdictClass}`}>
        <span>{verdict}</span>
        <span className="feedback__pace">
          You: <strong>{timeSeconds}s</strong> · Target: ~{targetSeconds}s ({paceNote})
        </span>
      </div>

      {skipped && (
        <p className="feedback__note">
          Skipped questions do not change your difficulty level, but this one
          won’t come back around straight away.
        </p>
      )}

      <div className="feedback__explanation">
        <p className="feedback__label">
          Why {question.correct} is correct
        </p>
        <ParagraphText text={question.explanation} />
      </div>

      {wrongRows.length > 0 && (
        <div className="feedback__wrong">
          <p className="feedback__label">Why the other choices are wrong</p>
          <ul className="whynot">
            {wrongRows.map((row) => (
              <li key={row.id} className={`whynot__item ${row.wasPicked ? 'is-picked' : ''}`}>
                <span className="whynot__head">
                  <span className="whynot__label">Why not {row.id}</span>
                  {row.wasPicked && <span className="whynot__tag">Your answer</span>}
                </span>
                <span className="whynot__text">
                  <MathText text={row.text} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
