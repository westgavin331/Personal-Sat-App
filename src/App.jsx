import { useCallback, useEffect, useMemo, useState } from 'react'

import BottomBar from './components/BottomBar.jsx'
import Calculator from './components/Calculator.jsx'
import PaneDivider from './components/PaneDivider.jsx'
import QuestionScreen from './components/QuestionScreen.jsx'
import StartScreen from './components/StartScreen.jsx'
import SummaryScreen from './components/SummaryScreen.jsx'
import TopBar from './components/TopBar.jsx'

import { SECTIONS } from './lib/constants.js'
import {
  CALC_DEFAULT_WIDTH,
  CALC_MIN_WIDTH,
  clampCalculatorWidth,
} from './lib/layout.js'
import { clearState, loadState, saveState } from './lib/storage.js'
import {
  advance,
  beginSession,
  canGoBack,
  historyForSummary,
  isReviewing,
  moveView,
  skipQuestion,
  submitAnswer,
  viewQuestion,
} from './lib/sessionFlow.js'

const TOAST_MS = 6000

/** Clamp against the live viewport width. */
function clampWidth(width) {
  return clampCalculatorWidth(width, typeof window === 'undefined' ? 1280 : window.innerWidth)
}

/**
 * Screen wiring only — the question flow itself lives in lib/sessionFlow.js.
 * Each transition returns a new persisted state, a new session, and possibly a
 * toast; this component just stores them.
 */
export default function App() {
  const [state, setState] = useState(loadState)
  const [view, setView] = useState('start')
  const [session, setSession] = useState(null)
  const [toast, setToast] = useState(null)

  // The calculator panel is mounted on first use and then kept mounted (hidden
  // when closed) so the Desmos script loads once and expressions persist.
  const [calculator, setCalculator] = useState({
    mounted: false,
    open: false,
    width: CALC_DEFAULT_WIDTH,
  })

  const resizeCalculator = useCallback((width) => {
    setCalculator((prev) => ({ ...prev, width: clampWidth(width) }))
  }, [])

  // Keep the pane within bounds when the window itself changes size.
  useEffect(() => {
    if (!calculator.open) return undefined
    const onResize = () => resizeCalculator(calculator.width)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [calculator.open, calculator.width, resizeCalculator])

  // Persist on every change to progress or the attempt log.
  useEffect(() => {
    saveState(state)
  }, [state])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

  const applyTransition = useCallback((result) => {
    setState(result.state)
    setSession(result.session)
    if (result.toast) setToast({ id: Date.now(), message: result.toast })
  }, [])

  const startSession = useCallback(
    (section, difficulties) => {
      applyTransition(beginSession({ state, section, difficulties }))
      setView('question')
    },
    [state, applyTransition],
  )

  const submit = useCallback(() => {
    if (!session || session.submitted) return
    applyTransition(submitAnswer({ state, session }))
  }, [state, session, applyTransition])

  const skip = useCallback(() => {
    if (!session || session.submitted) return
    applyTransition(skipQuestion({ state, session }))
  }, [state, session, applyTransition])

  const next = useCallback(() => {
    if (!session) return
    // While reviewing an earlier question, Next walks forward through the
    // answered ones and lands back on the live question.
    if (isReviewing(session)) {
      setSession(moveView(session, 1))
      return
    }
    if (!session.submitted) return
    applyTransition(advance({ state, session }))
  }, [state, session, applyTransition])

  const back = useCallback(() => {
    if (!session) return
    setSession(moveView(session, -1))
  }, [session])

  const jumpTo = useCallback(
    (index) => {
      if (!session) return
      setSession({ ...viewQuestion(session, index), navigatorOpen: false })
    },
    [session],
  )

  const patchSession = useCallback((patch) => {
    setSession((prev) => (prev ? { ...prev, ...patch } : prev))
  }, [])

  const canSubmit = useMemo(() => {
    if (!session || session.submitted || isReviewing(session)) return false
    if (session.current.question.choices) return session.response !== null
    return String(session.response ?? '').trim().length > 0
  }, [session])

  // Keyboard shortcuts: A–D to pick a choice, Enter to check/advance. Ignored
  // while typing into the free-response box, which has its own Enter handling.
  useEffect(() => {
    if (view !== 'question' || !session) return undefined

    const onKeyDown = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const typing = event.target instanceof HTMLInputElement

      if (!typing && event.key === 'ArrowLeft' && canGoBack(session)) {
        event.preventDefault()
        back()
        return
      }
      if (!typing && event.key === 'ArrowRight' && isReviewing(session)) {
        event.preventDefault()
        next()
        return
      }
      if (isReviewing(session)) return

      if (event.key === 'Enter') {
        if (session.submitted) {
          event.preventDefault()
          next()
        } else if (canSubmit && !typing) {
          event.preventDefault()
          submit()
        }
        return
      }

      if (typing || session.submitted) return
      const choices = session.current.question.choices
      if (!choices) return
      const letter = event.key.toUpperCase()
      if (choices.some((choice) => choice.id === letter)) {
        event.preventDefault()
        patchSession({ response: letter })
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [view, session, canSubmit, next, back, submit, patchSession])

  if (view === 'start') {
    return (
      <div className="app">
        <StartScreen
          state={state}
          onStart={startSession}
          onReset={() => setState(clearState())}
        />
      </div>
    )
  }

  if (view === 'summary') {
    return (
      <div className="app">
        <SummaryScreen
          state={state}
          section={session.section}
          history={historyForSummary(session)}
          onResume={() => setView('question')}
          onHome={() => {
            setSession(null)
            setView('start')
          }}
        />
      </div>
    )
  }

  const { current, section } = session
  const targetSeconds = SECTIONS[section].targetSeconds
  const showCalculator = section === 'math'

  // Either the live question or, when stepping back, a previously answered one
  // shown read-only exactly as it was answered.
  const reviewing = isReviewing(session)
  const past = reviewing ? session.history[session.viewIndex] : null

  const shown = past
    ? {
        question: past.question,
        domain: past.domain,
        response: past.response,
        eliminated: past.eliminated ?? [],
        flagged: past.flagged,
        submitted: true,
        result: past.result,
      }
    : {
        question: current.question,
        domain: current.domain,
        response: session.response,
        eliminated: session.eliminated,
        flagged: session.flagged,
        submitted: session.submitted,
        result: session.result,
      }

  const questionNumber = reviewing ? session.viewIndex + 1 : session.history.length + 1

  return (
    <div className="app">
      <TopBar
        section={section}
        domain={shown.domain}
        result={shown.result}
        targetSeconds={targetSeconds}
        showCalculator={showCalculator}
        calculatorOpen={calculator.open}
        onToggleCalculator={() =>
          setCalculator((prev) => ({
            ...prev,
            mounted: true,
            open: !prev.open,
            // Re-clamp on open in case the window was resized while it was shut.
            width: clampWidth(prev.width),
          }))
        }
        onEnd={() => setView('summary')}
      />

      <div className="workspace">
        {showCalculator && calculator.mounted && (
          <Calculator
            open={calculator.open}
            width={calculator.width}
            onClose={() => setCalculator((prev) => ({ ...prev, open: false }))}
          />
        )}
        {showCalculator && calculator.open && (
          <PaneDivider
            width={calculator.width}
            onResize={resizeCalculator}
            min={CALC_MIN_WIDTH}
            max={clampWidth(Number.MAX_SAFE_INTEGER)}
          />
        )}

        <QuestionScreen
          question={shown.question}
          questionNumber={questionNumber}
          response={shown.response}
          eliminated={shown.eliminated}
          flagged={shown.flagged}
          eliminatorOn={session.eliminatorOn}
          submitted={shown.submitted}
          reviewing={reviewing}
          result={shown.result}
          targetSeconds={targetSeconds}
          onSelect={(id) => patchSession({ response: id })}
          onFreeResponseChange={(value) => patchSession({ response: value })}
          onSubmit={submit}
          onToggleFlag={() => patchSession({ flagged: !session.flagged })}
          onToggleEliminator={() => patchSession({ eliminatorOn: !session.eliminatorOn })}
          onToggleEliminated={(id) =>
            patchSession({
              eliminated: session.eliminated.includes(id)
                ? session.eliminated.filter((choiceId) => choiceId !== id)
                : [...session.eliminated, id],
            })
          }
        />
      </div>

      <BottomBar
        questionNumber={questionNumber}
        history={session.history}
        flagged={shown.flagged}
        submitted={shown.submitted}
        canSubmit={canSubmit}
        navigatorOpen={session.navigatorOpen}
        viewIndex={session.viewIndex}
        reviewing={reviewing}
        canGoBack={canGoBack(session)}
        onToggleNavigator={() => patchSession({ navigatorOpen: !session.navigatorOpen })}
        onJump={jumpTo}
        onBack={back}
        onSubmit={submit}
        onSkip={skip}
        onNext={next}
      />

      {toast && <div className="toast">{toast.message}</div>}
    </div>
  )
}
