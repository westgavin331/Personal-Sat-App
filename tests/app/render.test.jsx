// Render checks. These import the real components and render them with
// react-dom/server, so a crash, a bad prop, or a missing layout class fails
// here rather than in the browser.
//
// Run with:  npm run test:app
// (Vite compiles the JSX into a server-render bundle, then Node runs it.)

import test from 'node:test'
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'

import App from '../../src/App.jsx'
import BottomBar from '../../src/components/BottomBar.jsx'
import Calculator from '../../src/components/Calculator.jsx'
import PaneDivider from '../../src/components/PaneDivider.jsx'
import MathText from '../../src/components/MathText.jsx'
import QuestionScreen from '../../src/components/QuestionScreen.jsx'
import SummaryScreen from '../../src/components/SummaryScreen.jsx'
import TopBar from '../../src/components/TopBar.jsx'
import Navigator from '../../src/components/Navigator.jsx'
import questions from '../../src/data/questions.json'
import { emptyState } from '../../src/lib/storage.js'

const render = (element) => renderToStaticMarkup(element)

/** React escapes these when rendering text, so expected strings must match. */
const escapeHtml = (text) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')

/** Assert that rendered markup contains this plain text. */
const containsText = (html, text, message) =>
  assert.ok(html.includes(escapeHtml(text)), message)

const withPassage = questions.find((q) => q.passage)
const withoutPassage = questions.find((q) => !q.passage && q.choices)
const freeResponse = questions.find((q) => !q.choices)

const noop = () => {}

function questionProps(question, overrides = {}) {
  return {
    question,
    questionNumber: 1,
    response: null,
    eliminated: [],
    flagged: false,
    eliminatorOn: false,
    submitted: false,
    result: null,
    targetSeconds: 71,
    onSelect: noop,
    onFreeResponseChange: noop,
    onSubmit: noop,
    onToggleFlag: noop,
    onToggleEliminator: noop,
    onToggleEliminated: noop,
    ...overrides,
  }
}

// --------------------------------------------------------------------------

test('the whole app renders its start screen without throwing', () => {
  // Also exercises storage.loadState with no `window` available, which must
  // fall back to an empty state rather than crash.
  const html = render(<App />)
  assert.match(html, /Reading and Writing/)
  assert.match(html, /Math/)
  assert.match(html, /Choose a section/)
})

test('start screen reports the bank size per section', () => {
  // Derived from the bank so this tracks the data instead of going stale every
  // time questions are added.
  const total = (section) => questions.filter((q) => q.section === section).length
  const html = render(<App />)
  assert.match(html, new RegExp(`${total('reading_writing')} questions`), 'R&W total')
  assert.match(html, new RegExp(`${total('math')} questions`), 'Math total')
  assert.equal(total('reading_writing') + total('math'), questions.length)
})

test('a question with a passage uses the split layout', () => {
  const html = render(<QuestionScreen {...questionProps(withPassage)} />)
  assert.match(html, /class="split"/)
  assert.match(html, /split__pane--left/)
  containsText(html, withPassage.passage.slice(0, 40), 'passage text should be on the page')
})

test('a question without a passage uses the single centred column', () => {
  const html = render(<QuestionScreen {...questionProps(withoutPassage)} />)
  assert.doesNotMatch(html, /class="split"/)
  assert.match(html, /class="single"/)
})

test('choices render as lettered boxes', () => {
  const html = render(<QuestionScreen {...questionProps(withoutPassage)} />)
  for (const choice of withoutPassage.choices) {
    assert.ok(
      html.includes(`<span class="choice__letter">${choice.id}</span>`),
      `choice ${choice.id} should render its letter`,
    )
  }
})

test('a selected choice is marked before submitting', () => {
  const html = render(
    <QuestionScreen {...questionProps(withoutPassage, { response: 'B' })} />,
  )
  assert.match(html, /is-selected/)
  assert.doesNotMatch(html, /is-correct/, 'no answer feedback before submitting')
})

test('after submitting, the correct choice is green and a wrong pick is red', () => {
  const wrongPick = withoutPassage.choices.find((c) => c.id !== withoutPassage.correct).id
  const html = render(
    <QuestionScreen
      {...questionProps(withoutPassage, {
        response: wrongPick,
        submitted: true,
        result: { correct: false, timeSeconds: 84 },
      })}
    />,
  )
  assert.match(html, /is-correct/)
  assert.match(html, /is-wrong/)
  assert.match(html, /Correct answer/)
  assert.match(html, /Your answer/)
})

test('the explanation shows after submitting — including when correct', () => {
  const html = render(
    <QuestionScreen
      {...questionProps(withoutPassage, {
        response: withoutPassage.correct,
        submitted: true,
        result: { correct: true, timeSeconds: 47 },
      })}
    />,
  )
  assert.match(html, new RegExp(`Why ${withoutPassage.correct} is correct`))
  containsText(html, withoutPassage.explanation.slice(0, 30), 'explanation text should be present')
  assert.doesNotMatch(html, /choice is-wrong/, 'no choice marked wrong on a correct answer')
})

// --------------------------------------------------------------------------
// why the other choices are wrong
// --------------------------------------------------------------------------

test('every wrong choice is explained, in choice order', () => {
  const html = render(
    <QuestionScreen
      {...questionProps(withoutPassage, {
        response: withoutPassage.correct,
        submitted: true,
        result: { correct: true, timeSeconds: 40 },
      })}
    />,
  )

  const wrongIds = withoutPassage.choices
    .map((choice) => choice.id)
    .filter((id) => id !== withoutPassage.correct)

  assert.equal(wrongIds.length, 3)
  for (const id of wrongIds) {
    assert.match(html, new RegExp(`Why not ${id}`), `missing the reason for ${id}`)
    containsText(html, withoutPassage.wrong_explanations[id].slice(0, 30), `missing the text for ${id}`)
  }

  assert.doesNotMatch(
    html,
    new RegExp(`Why not ${withoutPassage.correct}`),
    'the correct answer must not be explained away as wrong',
  )

  // Rendered in A/B/C/D order rather than object key order.
  const positions = wrongIds.map((id) => html.indexOf(`Why not ${id}`))
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b))
})

test('the wrong-choice reasons appear even when the answer was correct', () => {
  const correctHtml = render(
    <QuestionScreen
      {...questionProps(withoutPassage, {
        response: withoutPassage.correct,
        submitted: true,
        result: { correct: true, timeSeconds: 40 },
      })}
    />,
  )
  assert.match(correctHtml, /Why the other choices are wrong/)
  assert.doesNotMatch(correctHtml, /is-picked/, 'nothing to mark when the pick was right')
})

test('the choice actually picked is marked among the reasons', () => {
  const wrongPick = withoutPassage.choices.find((c) => c.id !== withoutPassage.correct).id
  const html = render(
    <QuestionScreen
      {...questionProps(withoutPassage, {
        response: wrongPick,
        submitted: true,
        result: { correct: false, timeSeconds: 90 },
      })}
    />,
  )
  assert.match(html, /is-picked/)
  assert.match(html, /Your answer/)
  // Still shows all three, not just the one picked.
  for (const choice of withoutPassage.choices) {
    if (choice.id === withoutPassage.correct) continue
    assert.match(html, new RegExp(`Why not ${choice.id}`))
  }
})

test('a skipped question still shows why every choice is wrong', () => {
  const html = render(
    <QuestionScreen
      {...questionProps(withoutPassage, {
        response: null,
        submitted: true,
        result: { correct: null, skipped: true, timeSeconds: 8 },
      })}
    />,
  )
  assert.match(html, /Why the other choices are wrong/)
  assert.doesNotMatch(html, /is-picked/, 'nothing was picked')
})

test('free-response questions have no wrong-choice section', () => {
  const html = render(
    <QuestionScreen
      {...questionProps(freeResponse, {
        response: '3',
        submitted: true,
        result: { correct: false, timeSeconds: 120 },
        targetSeconds: 95,
      })}
    />,
  )
  assert.equal(freeResponse.wrong_explanations, null, 'fixture should be free-response')
  assert.doesNotMatch(html, /Why the other choices are wrong/)
  assert.doesNotMatch(html, /Why not /)
})

test('nothing is shown before submitting', () => {
  const html = render(<QuestionScreen {...questionProps(withoutPassage)} />)
  assert.doesNotMatch(html, /Why not /)
  assert.doesNotMatch(html, /Why the other choices are wrong/)
})

test('the pacing comparison appears with the submitted time', () => {
  const html = render(
    <QuestionScreen
      {...questionProps(withoutPassage, {
        response: withoutPassage.correct,
        submitted: true,
        result: { correct: true, timeSeconds: 47 },
      })}
    />,
  )
  assert.match(html, /You: <strong>47s<\/strong>/)
  assert.match(html, /Target: ~71s/)
})

test('free-response questions render an input instead of choices', () => {
  const html = render(<QuestionScreen {...questionProps(freeResponse, { targetSeconds: 95 })} />)
  assert.match(html, /freeresponse__input/)
  assert.doesNotMatch(html, /choice__letter/)
})

test('a wrong free-response answer reveals the correct value', () => {
  const html = render(
    <QuestionScreen
      {...questionProps(freeResponse, {
        response: '3',
        submitted: true,
        result: { correct: false, timeSeconds: 120 },
        targetSeconds: 95,
      })}
    />,
  )
  assert.match(html, /Correct answer/)
  containsText(html, freeResponse.correct)
})

test('the eliminator tool only offers strike-out buttons when switched on', () => {
  const off = render(<QuestionScreen {...questionProps(withoutPassage)} />)
  assert.doesNotMatch(off, /class="strike/)

  const on = render(
    <QuestionScreen {...questionProps(withoutPassage, { eliminatorOn: true })} />,
  )
  assert.match(on, /class="strike/)
})

test('an eliminated choice is struck through', () => {
  const html = render(
    <QuestionScreen
      {...questionProps(withoutPassage, { eliminatorOn: true, eliminated: ['A'] })}
    />,
  )
  assert.match(html, /is-eliminated/)
})

test('the top bar shows a static target while answering, a comparison after', () => {
  const during = render(
    <TopBar section="math" domain="algebra" result={null} targetSeconds={95} onEnd={noop} />,
  )
  assert.match(during, /Target pace ~95s/)
  assert.doesNotMatch(during, /You:/, 'no running clock during the question')

  const after = render(
    <TopBar
      section="math"
      domain="algebra"
      result={{ correct: true, timeSeconds: 60 }}
      targetSeconds={95}
      onEnd={noop}
    />,
  )
  assert.match(after, /You: <strong>60s<\/strong>/)
})

test('the navigator grid shows answered questions and the current one', () => {
  const html = render(
    <Navigator
      history={[
        { correct: true, flagged: false },
        { correct: false, flagged: true },
      ]}
      currentFlagged={false}
      onClose={noop}
    />,
  )
  assert.match(html, /navcell--correct/)
  assert.match(html, /navcell--wrong/)
  assert.match(html, /navcell--current/)
  assert.match(html, /1 of 2 correct/)
})

test('the session summary reports totals and per-domain rows', () => {
  const state = emptyState()
  const html = render(
    <SummaryScreen
      state={state}
      section="reading_writing"
      history={[
        { domain: 'craft_and_structure', correct: true, timeSeconds: 60, flagged: false },
        { domain: 'craft_and_structure', correct: false, timeSeconds: 80, flagged: false },
        { domain: 'algebra_not_in_section', correct: true, timeSeconds: 10, flagged: false },
      ]}
      onResume={noop}
      onHome={noop}
    />,
  )
  assert.match(html, /Craft and Structure/)
  assert.match(html, /Accuracy/)
  assert.match(html, /67%/, '2 of 3 correct')
  assert.match(html, /50s/, 'average of 60, 80 and 10')
})

test('the summary handles a session ended with nothing answered', () => {
  const html = render(
    <SummaryScreen
      state={emptyState()}
      section="math"
      history={[]}
      onResume={noop}
      onHome={noop}
    />,
  )
  assert.match(html, /before answering anything/)
})

test('a skipped question reads as neutral, not as a miss', () => {
  const html = render(
    <QuestionScreen
      {...questionProps(withoutPassage, {
        response: null,
        submitted: true,
        result: { correct: null, skipped: true, timeSeconds: 12 },
      })}
    />,
  )
  assert.match(html, /is-skipped/)
  assert.match(html, /Skipped/)
  assert.doesNotMatch(html, /choice is-wrong/, 'no choice marked red on a skip')
  assert.match(html, /is-correct/, 'the correct answer is still revealed')
  assert.match(html, new RegExp(`Why ${withoutPassage.correct} is correct`))
})

test('the bottom bar offers Skip alongside Check answer, and neither after submitting', () => {
  const before = render(
    <BottomBar
      questionNumber={1}
      history={[]}
      flagged={false}
      submitted={false}
      canSubmit={false}
      navigatorOpen={false}
      onToggleNavigator={noop}
      onSubmit={noop}
      onSkip={noop}
      onNext={noop}
    />,
  )
  assert.match(before, />Skip</)
  assert.match(before, />Check answer</)

  const after = render(
    <BottomBar
      questionNumber={1}
      history={[]}
      flagged={false}
      submitted
      canSubmit={false}
      navigatorOpen={false}
      onToggleNavigator={noop}
      onSubmit={noop}
      onSkip={noop}
      onNext={noop}
    />,
  )
  assert.doesNotMatch(after, />Skip</)
  assert.match(after, />Next</)
})

test('the calculator toggle appears for Math only', () => {
  const math = render(
    <TopBar
      section="math"
      domain="algebra"
      result={null}
      targetSeconds={95}
      showCalculator
      calculatorOpen={false}
      onToggleCalculator={noop}
      onEnd={noop}
    />,
  )
  assert.match(math, /Calculator/)

  const reading = render(
    <TopBar
      section="reading_writing"
      domain="craft_and_structure"
      result={null}
      targetSeconds={71}
      showCalculator={false}
      onToggleCalculator={noop}
      onEnd={noop}
    />,
  )
  assert.doesNotMatch(reading, /Calculator/)
})

test('the summary separates skips from scored answers and shows the focus column', () => {
  const html = render(
    <SummaryScreen
      state={emptyState()}
      section="reading_writing"
      history={[
        { domain: 'craft_and_structure', correct: true, skipped: false, timeSeconds: 60 },
        { domain: 'craft_and_structure', correct: false, skipped: false, timeSeconds: 80 },
        { domain: 'expression_of_ideas', correct: false, skipped: true, timeSeconds: 5 },
      ]}
      onResume={noop}
      onHome={noop}
    />,
  )
  assert.match(html, /Skipped \(not scored\)/)
  assert.match(html, /50%/, 'accuracy counts 1 of 2, ignoring the skip')
  assert.match(html, /Comes up/)
  assert.match(html, /Normal/, 'an untouched profile reads as Normal')
})

test('the navigator distinguishes skipped questions', () => {
  const html = render(
    <Navigator
      history={[
        { correct: true, skipped: false, flagged: false },
        { correct: null, skipped: true, flagged: false },
      ]}
      currentFlagged={false}
      onClose={noop}
    />,
  )
  assert.match(html, /navcell--skipped/)
  assert.match(html, /1 skipped/)
  assert.match(html, /1 of 1 correct/, 'the skip is excluded from the ratio')
})

test('the open calculator is a sized pane in the layout, not an overlay', () => {
  const html = render(<Calculator open width={480} onClose={noop} />)
  assert.match(html, /class="calcpane"/)
  assert.match(html, /width:480px/, 'the divider width drives the pane')
  assert.match(html, /display:flex/)
  assert.doesNotMatch(html, /position:\s*fixed/, 'a docked pane must not float')
})

test('the closed calculator takes no layout space at all', () => {
  const html = render(<Calculator open={false} width={480} onClose={noop} />)
  assert.match(html, /display:none/)
  assert.match(html, /aria-hidden="true"/)
})

test('the resize divider exposes its range', () => {
  const html = render(<PaneDivider width={460} min={320} max={900} onResize={noop} />)
  assert.match(html, /role="separator"/)
  assert.match(html, /aria-orientation="vertical"/)
  assert.match(html, /aria-valuenow="460"/)
  assert.match(html, /aria-valuemin="320"/)
  assert.match(html, /aria-valuemax="900"/)
  assert.match(html, /tabindex="0"/, 'keyboard-reachable')
})

// --------------------------------------------------------------------------
// exponent rendering
// --------------------------------------------------------------------------

// A real question whose stem and choices carry ^ notation.
const withExponents = questions.find(
  (q) => q.choices && q.stem.includes('^') && q.choices.some((c) => c.text.includes('^')),
)

test('exponents in the stem render as superscripts, not raw carets', () => {
  assert.ok(withExponents, 'no question with exponents in stem and choices')
  const html = render(<QuestionScreen {...questionProps(withExponents)} />)

  const stemHtml = html.slice(html.indexOf('class="stem"'), html.indexOf('class="choices"'))
  assert.match(stemHtml, /<sup>/, 'the stem should contain a superscript')
  assert.doesNotMatch(stemHtml, /\^/, 'no raw caret should survive in the stem')
})

test('exponents in answer choices render as superscripts', () => {
  const html = render(<QuestionScreen {...questionProps(withExponents)} />)
  const choicesHtml = html.slice(html.indexOf('class="choices"'))
  assert.match(choicesHtml, /<sup>/)
  assert.doesNotMatch(choicesHtml, /\^/, 'no raw caret should survive in the choices')
})

test('a specific exponent lands in its own sup element', () => {
  const html = render(<MathText text="12x^3 + 2x^(1/5)" />)
  assert.equal(html, '12x<sup>3</sup> + 2x<sup>1/5</sup>')
})

test('explanations and wrong-choice reasons render exponents too', () => {
  const question = questions.find(
    (q) => q.wrong_explanations && Object.values(q.wrong_explanations).some((t) => t.includes('^')),
  )
  assert.ok(question, 'no wrong_explanations contain exponents')

  const wrongPick = question.choices.find((c) => c.id !== question.correct).id
  const html = render(
    <QuestionScreen
      {...questionProps(question, {
        response: wrongPick,
        submitted: true,
        result: { correct: false, timeSeconds: 100 },
      })}
    />,
  )
  const feedbackHtml = html.slice(html.indexOf('class="feedback"'))
  assert.match(feedbackHtml, /<sup>/)
  assert.doesNotMatch(feedbackHtml, /\^/, 'no raw caret should survive in the feedback')
})

test('no raw caret survives anywhere in the bank once rendered', () => {
  for (const question of questions) {
    const html = render(
      <QuestionScreen
        {...questionProps(question, {
          response: question.choices ? question.correct : '1',
          submitted: true,
          result: { correct: true, timeSeconds: 60 },
        })}
      />,
    )
    assert.doesNotMatch(html, /\^/, `${question.id} rendered a raw caret`)
  }
})

// --------------------------------------------------------------------------
// notes formatting, review mode, elimination
// --------------------------------------------------------------------------

test('research notes render as a real bulleted list', () => {
  const notesQuestion = questions.find((q) => /following notes/i.test(q.passage ?? ''))
  assert.ok(notesQuestion, 'expected a notes question')

  const html = render(<QuestionScreen {...questionProps(notesQuestion)} />)
  assert.match(html, /<ul class="notes">/, 'notes should be a list')
  assert.match(html, /<li class="notes__item">/)

  const bulletCount = (html.match(/notes__item/g) ?? []).length
  assert.ok(bulletCount >= 3, `expected several notes, found ${bulletCount}`)
  assert.doesNotMatch(html, /•/, 'the bullet glyph is drawn by CSS, not left in the text')
})

test('an ordinary stem is not turned into a list', () => {
  const plain = questions.find((q) => !/following notes/i.test(q.passage ?? '') && !q.passage)
  const html = render(<QuestionScreen {...questionProps(plain)} />)
  assert.doesNotMatch(html, /<ul class="notes">/)
})

test('a reviewed question is shown read-only with its original answer', () => {
  const question = questions.find((q) => q.choices)
  const wrongPick = question.choices.find((c) => c.id !== question.correct).id
  const html = render(
    <QuestionScreen
      {...questionProps(question, {
        response: wrongPick,
        submitted: true,
        reviewing: true,
        result: { correct: false, timeSeconds: 70 },
      })}
    />,
  )
  assert.match(html, /Reviewing an answered question/)
  assert.match(html, /choice is-wrong/, 'the original answer is still marked')
  assert.match(html, /disabled/, 'choices are not re-answerable')
})

test('the eliminator offers a cross-out control for each choice when on', () => {
  const question = questions.find((q) => q.choices)
  const html = render(
    <QuestionScreen {...questionProps(question, { eliminatorOn: true })} />,
  )
  const strikes = (html.match(/class="strike/g) ?? []).length
  assert.equal(strikes, question.choices.length, 'one cross-out control per choice')
  assert.match(html, /Cross out choice A/)
})

test('an eliminated choice is struck through and can be restored', () => {
  const question = questions.find((q) => q.choices)
  const html = render(
    <QuestionScreen
      {...questionProps(question, { eliminatorOn: true, eliminated: ['A', 'C'] })}
    />,
  )
  assert.match(html, /is-eliminated/)
  assert.match(html, /Restore choice A/)
  assert.match(html, /Restore choice C/)
})

test('the start screen offers adaptive plus the three difficulty levels', () => {
  const html = render(<App />)
  assert.match(html, /Adaptive/)
  assert.match(html, />Easy</)
  assert.match(html, />Medium</)
  assert.match(html, />Hard</)
  assert.match(html, /questions get harder when you answer correctly/i)
})

test('every question in the bank renders in both answered and unanswered states', () => {
  for (const question of questions) {
    const wrongPick = question.choices
      ? question.choices.find((c) => c.id !== question.correct)?.id
      : 'nonsense'
    assert.doesNotThrow(() => {
      render(<QuestionScreen {...questionProps(question)} />)
      render(
        <QuestionScreen
          {...questionProps(question, {
            response: wrongPick,
            submitted: true,
            result: { correct: false, timeSeconds: 70 },
          })}
        />,
      )
    }, `${question.id} failed to render`)
  }
})
