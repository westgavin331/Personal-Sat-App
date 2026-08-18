import ChoiceList from './ChoiceList.jsx'
import Feedback from './Feedback.jsx'
import FreeResponse from './FreeResponse.jsx'
import ParagraphText from './ParagraphText.jsx'
import { TIER_LABELS } from '../lib/constants.js'

/**
 * Question layout (spec section 4):
 *  - a question with a `passage` gets the split pane, passage left, question
 *    and choices right, divider between
 *  - everything else (word-in-blank R&W, all Math) gets one centred column
 */
export default function QuestionScreen({
  question,
  questionNumber,
  response,
  eliminated,
  flagged,
  eliminatorOn,
  submitted,
  result,
  targetSeconds,
  onSelect,
  onFreeResponseChange,
  onSubmit,
  onToggleFlag,
  onToggleEliminator,
  onToggleEliminated,
}) {
  const body = (
    <>
      <div className="qhead">
        <span className="qhead__number">{questionNumber}</span>

        <button
          type="button"
          className={`tool ${flagged ? 'is-active' : ''}`}
          onClick={onToggleFlag}
          aria-pressed={flagged}
        >
          <span className="tool__icon">{flagged ? '🚩' : '⚐'}</span>
          Mark for Review
        </button>

        <span className="qhead__spacer" />

        <span className="qhead__meta">{TIER_LABELS[question.difficulty]}</span>

        {question.choices && !submitted && (
          <button
            type="button"
            className={`tool ${eliminatorOn ? 'is-active' : ''}`}
            onClick={onToggleEliminator}
            aria-pressed={eliminatorOn}
            title="Cross out answer choices you have ruled out"
          >
            <span className="tool__icon">
              <s>ABC</s>
            </span>
          </button>
        )}
      </div>

      <ParagraphText className="stem" text={question.stem} />

      {question.choices ? (
        <ChoiceList
          choices={question.choices}
          selected={response}
          eliminated={eliminated}
          correctId={question.correct}
          submitted={submitted}
          eliminatorOn={eliminatorOn}
          onSelect={onSelect}
          onToggleEliminated={onToggleEliminated}
        />
      ) : (
        <FreeResponse
          value={response ?? ''}
          submitted={submitted}
          isCorrect={result?.correct === true}
          correctAnswer={question.correct}
          onChange={onFreeResponseChange}
          onSubmit={onSubmit}
        />
      )}

      {submitted && result && (
        <Feedback
          question={question}
          response={response}
          isCorrect={result.correct === true}
          skipped={result.skipped === true}
          timeSeconds={result.timeSeconds}
          targetSeconds={targetSeconds}
        />
      )}
    </>
  )

  if (question.passage) {
    return (
      <div className="content">
        <div className="split">
          <div className="split__pane split__pane--left">
            <ParagraphText className="passage" text={question.passage} />
          </div>
          <div className="split__pane">{body}</div>
        </div>
      </div>
    )
  }

  return (
    <div className="content">
      <div className="single">
        <div className="single__inner">{body}</div>
      </div>
    </div>
  )
}
