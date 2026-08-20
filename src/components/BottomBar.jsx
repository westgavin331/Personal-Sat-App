import Navigator from './Navigator.jsx'

export default function BottomBar({
  questionNumber,
  history,
  flagged,
  submitted,
  canSubmit,
  navigatorOpen,
  viewIndex,
  reviewing,
  canGoBack,
  onToggleNavigator,
  onJump,
  onBack,
  onSubmit,
  onSkip,
  onNext,
}) {
  return (
    <footer className="bottombar">
      <div className="bottombar__label">
        <button
          type="button"
          className="btn btn--ghost"
          disabled={!canGoBack}
          onClick={onBack}
        >
          Back
        </button>
      </div>

      <button
        type="button"
        className="btn btn--ghost"
        onClick={onToggleNavigator}
        aria-expanded={navigatorOpen}
      >
        Question {questionNumber} ▾
      </button>

      {navigatorOpen && (
        <Navigator
          history={history}
          currentFlagged={flagged}
          viewIndex={viewIndex}
          onJump={onJump}
          onClose={onToggleNavigator}
        />
      )}

      <div className="bottombar__right">
        {reviewing ? (
          <button type="button" className="btn btn--primary" onClick={onNext}>
            Next
          </button>
        ) : submitted ? (
          <button type="button" className="btn btn--primary" onClick={onNext}>
            Next
          </button>
        ) : (
          <>
            <button type="button" className="btn btn--ghost" onClick={onSkip}>
              Skip
            </button>
            <button
              type="button"
              className="btn btn--primary"
              disabled={!canSubmit}
              onClick={onSubmit}
            >
              Check answer
            </button>
          </>
        )}
      </div>
    </footer>
  )
}
