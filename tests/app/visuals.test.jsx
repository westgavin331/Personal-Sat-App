// Rendering of question visuals.
//
// The most important test here is the last group: the `note` and
// `answer_choice_series` fields on a visual are authoring metadata, and most of
// the notes state the correct answer outright. They must never reach the page.

import test from 'node:test'
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'

import QuestionScreen from '../../src/components/QuestionScreen.jsx'
import QuestionVisual, {
  SUPPORTED_VISUAL_TYPES,
} from '../../src/components/visuals/QuestionVisual.jsx'
import questions from '../../src/data/questions.json'

const render = (element) => renderToStaticMarkup(element)

const escapeHtml = (text) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')

const withVisuals = questions.filter((q) => q.visual)
const byType = (type) => withVisuals.find((q) => q.visual.type === type)

const noop = () => {}
const questionProps = (question, overrides = {}) => ({
  question,
  questionNumber: 1,
  response: null,
  eliminated: [],
  flagged: false,
  eliminatorOn: false,
  submitted: false,
  result: null,
  targetSeconds: 95,
  onSelect: noop,
  onFreeResponseChange: noop,
  onSubmit: noop,
  onToggleFlag: noop,
  onToggleEliminator: noop,
  onToggleEliminated: noop,
  ...overrides,
})

/** The markup of the figure only, excluding stem, choices and feedback. */
function figureOf(html) {
  const start = html.indexOf('<figure')
  if (start === -1) return ''
  return html.slice(start, html.indexOf('</figure>', start) + '</figure>'.length)
}

// --------------------------------------------------------------------------
// coverage
// --------------------------------------------------------------------------

test('every visual type used in the bank has a renderer', () => {
  const used = [...new Set(withVisuals.map((q) => q.visual.type))].sort()
  const unsupported = used.filter((type) => !SUPPORTED_VISUAL_TYPES.includes(type))
  assert.deepEqual(unsupported, [], 'these types would render nothing')
})

test('all eight visual types are implemented', () => {
  for (const type of [
    'line_chart',
    'bar_chart',
    'scatter_chart',
    'table',
    'system_graph',
    'triangle_diagram',
    'parallel_lines_diagram',
    'dot_plot',
  ]) {
    assert.ok(SUPPORTED_VISUAL_TYPES.includes(type), `${type} is not implemented`)
  }
})

test('every visual in the bank renders some markup', () => {
  for (const question of withVisuals) {
    const html = render(<QuestionVisual visual={question.visual} />)
    assert.ok(html.length > 0, `${question.id} (${question.visual.type}) rendered nothing`)
    assert.match(html, /<figure/, `${question.id} did not render a figure`)
  }
})

test('an unknown or missing visual renders nothing instead of breaking', () => {
  assert.equal(render(<QuestionVisual visual={{ type: 'sankey_of_the_future' }} />), '')
  assert.equal(render(<QuestionVisual visual={null} />), '')
  assert.equal(render(<QuestionVisual visual={{}} />), '')
})

// --------------------------------------------------------------------------
// per type
// --------------------------------------------------------------------------

// NOTE ON THE RECHARTS TYPES
// recharts 3 draws nothing during server rendering — it builds its chart in a
// client effect, so renderToStaticMarkup only ever yields the container. These
// tests therefore verify that each chart component mounts, is wired up and sized,
// and that its data shapes correctly (see tests/visualdata.test.js); the drawn
// SVG itself is only produced in a real browser and is NOT covered here.

test('chart types mount and lay out their container', () => {
  for (const type of ['line_chart', 'bar_chart', 'scatter_chart', 'system_graph']) {
    const html = render(<QuestionVisual visual={byType(type).visual} />)
    assert.match(html, /recharts-responsive-container/, `${type} did not mount a chart`)
    assert.match(html, /height:260px/, `${type} has no reserved height`)
  }
})

test('the self-drawn visuals do render their SVG', () => {
  // These are hand-written SVG rather than recharts, so they are fully checked.
  for (const type of ['triangle_diagram', 'parallel_lines_diagram', 'dot_plot']) {
    const html = render(<QuestionVisual visual={byType(type).visual} />)
    assert.match(html, /<svg/, `${type} produced no SVG`)
  }
})

test('the table renders real table markup, not a chart', () => {
  const question = byType('table')
  const html = render(<QuestionVisual visual={question.visual} />)

  assert.match(html, /<table/)
  assert.doesNotMatch(html, /<svg/, 'a table should not be drawn as a chart')

  for (const column of question.visual.columns) {
    assert.ok(html.includes(escapeHtml(column)), `missing column: ${column}`)
  }
  for (const row of question.visual.rows) {
    assert.ok(html.includes(escapeHtml(String(row[0]))), `missing row header: ${row[0]}`)
  }
})

test('the triangle is drawn to scale from its given sides', () => {
  const question = byType('triangle_diagram')
  const html = render(<QuestionVisual visual={question.visual} />)
  assert.match(html, /<polygon/, 'expected a drawn triangle')
  assert.ok(html.includes('>11<'), 'the adjacent side length should be labelled')
  assert.ok(html.includes('>28<'), 'the hypotenuse should be labelled')
  assert.match(html, /x°/, 'the unknown angle should be labelled')
})

test('the parallel-lines diagram labels its lines and the given angle', () => {
  const question = byType('parallel_lines_diagram')
  const html = render(<QuestionVisual visual={question.visual} />)
  assert.match(html, /145°/, 'the known angle should be shown')
  assert.match(html, /x°/, 'the unknown angle should be labelled')
  assert.ok(html.includes('>m<') && html.includes('>n<'), 'both lines should be named')
})

test('the system graph carries an intersection point to highlight', () => {
  const question = byType('system_graph')
  assert.ok(question.visual.highlight_point, 'fixture should have a highlight')
  const html = render(<QuestionVisual visual={question.visual} />)
  assert.match(html, /recharts-responsive-container/)
})

test('a reconstructed figure is marked as such', () => {
  const generated = withVisuals.find((q) => q.visual.generated)
  const html = render(<QuestionVisual visual={generated.visual} />)
  assert.match(html, /Reconstructed figure/)

  const original = withVisuals.find((q) => !q.visual.generated)
  const originalHtml = render(<QuestionVisual visual={original.visual} />)
  assert.doesNotMatch(originalHtml, /Reconstructed figure/)
})

// --------------------------------------------------------------------------
// placement
// --------------------------------------------------------------------------

test('the visual renders above the stem', () => {
  for (const question of withVisuals) {
    const html = render(<QuestionScreen {...questionProps(question)} />)
    const figureAt = html.indexOf('<figure')
    const stemAt = html.indexOf('class="stem"')
    assert.ok(figureAt > -1, `${question.id} rendered no figure`)
    assert.ok(stemAt > -1, `${question.id} rendered no stem`)
    assert.ok(figureAt < stemAt, `${question.id} put the figure below the stem`)
  }
})

test('questions without a visual render no figure at all', () => {
  const plain = questions.find((q) => !q.visual)
  const html = render(<QuestionScreen {...questionProps(plain)} />)
  assert.doesNotMatch(html, /<figure/)
})

// --------------------------------------------------------------------------
// the metadata must not leak
// --------------------------------------------------------------------------

test('a visual note never reaches the page — most of them state the answer', () => {
  const noted = withVisuals.filter((q) => q.visual.note)
  assert.ok(noted.length > 0, 'fixtures should include notes')

  for (const question of noted) {
    for (const submitted of [false, true]) {
      const html = render(
        <QuestionScreen
          {...questionProps(question, {
            submitted,
            response: submitted ? question.correct : null,
            result: submitted ? { correct: true, timeSeconds: 60 } : null,
          })}
        />,
      )
      assert.ok(
        !html.includes(escapeHtml(question.visual.note)),
        `${question.id} leaked its visual note (submitted=${submitted})`,
      )
      // A distinctive fragment, in case the note is ever rendered in pieces.
      const fragment = question.visual.note.slice(20, 60)
      assert.ok(
        !html.includes(escapeHtml(fragment)),
        `${question.id} leaked part of its visual note`,
      )
    }
  }
})

test('answer_choice_series never reaches the page', () => {
  const question = withVisuals.find((q) => q.visual.answer_choice_series)
  assert.ok(question, 'fixture should exist')

  const html = render(<QuestionScreen {...questionProps(question)} />)
  const meta = question.visual.answer_choice_series
  assert.ok(!html.includes(escapeHtml(meta.note)), 'leaked the answer_choice_series note')

  const figure = figureOf(html)
  assert.ok(
    !figure.includes(`correct_choice`) && !figure.includes(meta.correct_choice + ' shows'),
    'leaked which choice is correct',
  )
})

test('no figure gives away the answer before submitting', () => {
  for (const question of withVisuals) {
    const html = render(<QuestionScreen {...questionProps(question)} />)
    const figure = figureOf(html)
    assert.doesNotMatch(
      figure,
      /correct answer/i,
      `${question.id}'s figure mentions the correct answer`,
    )
  }
})

// --------------------------------------------------------------------------
// dot plot rendering
// --------------------------------------------------------------------------

test('the dot plot draws one dot per value over a labelled number line', () => {
  const question = byType('dot_plot')
  const html = render(<QuestionVisual visual={question.visual} />)

  const dots = (html.match(/<circle/g) ?? []).length
  assert.equal(dots, question.visual.values.length, 'one dot per data value')

  for (const value of new Set(question.visual.values)) {
    assert.ok(html.includes(`>${value}<`), `missing axis label for ${value}`)
  }
  assert.match(html, /<line/, 'expected a number line')
})

test('the dot plot describes itself for screen readers', () => {
  const question = byType('dot_plot')
  const html = render(<QuestionVisual visual={question.visual} />)
  assert.match(html, /aria-label="Dot plot of 15 values/)
})

// --------------------------------------------------------------------------
// the newly added visuals
// --------------------------------------------------------------------------

test('every question that mentions a figure now has one', () => {
  // The audit list: questions whose text refers to a figure they must display.
  const needVisuals = [
    'math-m1-01', 'math-m1-08', 'math-m1-10', 'math-m1-12', 'math-m2-01',
    'math-m2-13', 'math-m2-22', 'math-m2-24', 'pt5-math-m1-005',
    'pt5-math-m2-015', 'pt5-rw-m1-014', 'rw-m1-13', 'rw-m1-15', 'rw-m1-17',
    'rw-m2-13',
  ]
  for (const id of needVisuals) {
    const question = questions.find((q) => q.id === id)
    assert.ok(question, `${id} not found`)
    assert.ok(question.visual, `${id} still has no visual`)
    assert.ok(
      SUPPORTED_VISUAL_TYPES.includes(question.visual.type),
      `${id} has unsupported type ${question.visual.type}`,
    )
    const html = render(<QuestionVisual visual={question.visual} />)
    assert.match(html, /<figure/, `${id} rendered no figure`)
  }
})

test('no question still carries a prose description of its own figure', () => {
  // The original form of this test only caught "[graph: ...]" with a colon, and
  // so missed "[graph shows a line ...]" on nine questions. Any long bracketed
  // aside on a question that renders a figure is now a failure; short editorial
  // brackets in reading passages ("[The college is]") are unaffected because
  // those questions have no visual.
  for (const question of questions) {
    const text = `${question.stem} ${question.passage ?? ''}`

    assert.doesNotMatch(
      text,
      /\[[^\]]*\b(graph|chart|table|figure|diagram|scatterplot|dot plot|curve)\b[^\]]*\]/i,
      `${question.id} describes a figure in bracketed prose`,
    )

    if (question.visual) {
      assert.doesNotMatch(
        text,
        /\[[^\]]{10,}\]/,
        `${question.id} has a visual and a leftover bracketed description`,
      )
    }
  }
})

test('a stem never states the coordinates of its own answer', () => {
  // "[graph shows ... intersecting near (4,5)]" gave away answer C outright.
  for (const question of questions) {
    if (!question.choices) continue
    const answer = question.choices.find((c) => c.id === question.correct)?.text ?? ''
    if (!/^\(\s*-?\d/.test(answer)) continue // only coordinate-style answers

    const squash = (t) => t.replace(/\s+/g, '')
    assert.ok(
      !squash(question.stem).includes(squash(answer)),
      `${question.id} states its own answer ${answer} in the stem`,
    )
  }
})

// --------------------------------------------------------------------------
// visuals must agree with their own answer
// --------------------------------------------------------------------------

/** Linear interpolation along a polyline. */
function valueAt(points, x) {
  const sorted = [...points].sort((a, b) => a.x - b.x)
  let a = sorted[0]
  let b = sorted[1]
  for (let i = 0; i < sorted.length - 1; i++) {
    if (sorted[i].x <= x && x <= sorted[i + 1].x) {
      a = sorted[i]
      b = sorted[i + 1]
      break
    }
  }
  const t = (x - a.x) / (b.x - a.x)
  return a.y + t * (b.y - a.y)
}

test('a system graph marks a point that lies on every one of its curves', () => {
  // The bug this guards: a marked "solution" floating off the line, which makes
  // the figure contradict the answer key.
  const graphs = questions.filter((q) => q.visual?.type === 'system_graph')
  assert.ok(graphs.length > 0)

  for (const question of graphs) {
    const { curves, highlight_point: point } = question.visual
    assert.ok(point, `${question.id} has no marked solution`)

    for (const curve of curves) {
      const y = valueAt(curve.points, point.x)
      assert.ok(
        Math.abs(y - point.y) < 1e-6,
        `${question.id}: curve "${curve.name}" is at y=${y} where the solution says ${point.y}`,
      )
    }
  }
})

test('a line of best fit really is the best fit for its points', () => {
  const scatters = questions.filter((q) => q.visual?.type === 'scatter_chart' && q.visual.line_of_best_fit)

  for (const question of scatters) {
    const points = question.visual.points
    const n = points.length
    const meanX = points.reduce((s, p) => s + p.x, 0) / n
    const meanY = points.reduce((s, p) => s + p.y, 0) / n
    const slope =
      points.reduce((s, p) => s + (p.x - meanX) * (p.y - meanY), 0) /
      points.reduce((s, p) => s + (p.x - meanX) ** 2, 0)
    const intercept = meanY - slope * meanX

    const fit = question.visual.line_of_best_fit
    assert.ok(
      Math.abs(fit.slope - slope) < 0.05 && Math.abs(fit.intercept - intercept) < 0.1,
      `${question.id}: stored fit (${fit.slope}, ${fit.intercept}) is not the ` +
        `least-squares fit (${slope.toFixed(3)}, ${intercept.toFixed(3)})`,
    )
  }
})

test('the scatter question about points above the line has the count it claims', () => {
  const question = questions.find((q) => q.id === 'pt5-math-m2-011')
  const fit = question.visual.line_of_best_fit
  const above = question.visual.points.filter(
    (p) => p.y > fit.slope * p.x + fit.intercept,
  ).length

  const answer = question.choices.find((c) => c.id === question.correct).text
  assert.equal(String(above), answer, `graph shows ${above} points above the fit, answer says ${answer}`)
})

test('the corrected line question is consistent with its answer', () => {
  const question = questions.find((q) => q.id === 'math-m1-12')
  assert.match(question.stem, /\(-4,0\)/, 'stem should state the corrected x-intercept')
  assert.doesNotMatch(question.stem, /\(-8,0\)/, 'the contradictory point should be gone')

  // The drawn line must satisfy the correct answer, y = -2x - 8.
  const [a, b] = question.visual.series[0].data
  const slope = (b.y - a.y) / (b.x - a.x)
  assert.equal(slope, -2)
  const intercept = a.y - slope * a.x
  assert.equal(intercept, -8)
})
