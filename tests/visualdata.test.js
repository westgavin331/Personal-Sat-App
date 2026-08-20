// Data shaping and geometry behind the question visuals.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import {
  bestFitEndpoints,
  columnDecimals,
  curvesToSeries,
  dotPlotColumns,
  formatCell,
  isNumericColumn,
  mergeSeries,
  paddedDomain,
  rightTriangleGeometry,
} from '../src/lib/visualData.js'

const round = (n, places = 3) => Math.round(n * 10 ** places) / 10 ** places

// --------------------------------------------------------------------------
// mergeSeries
// --------------------------------------------------------------------------

test('a single series becomes one row per point', () => {
  const { rows, keys, isNumeric } = mergeSeries([
    { name: 'f', data: [{ x: 0, y: 8 }, { x: 5.5, y: 0 }] },
  ])
  assert.deepEqual(rows, [{ x: 0, s0: 8 }, { x: 5.5, s0: 0 }])
  assert.deepEqual(keys, [{ key: 's0', name: 'f' }])
  assert.equal(isNumeric, true)
})

test('series sharing an x axis line up in the same rows', () => {
  const { rows, keys } = mergeSeries([
    { name: 'a', data: [{ x: 1, y: 10 }, { x: 2, y: 20 }] },
    { name: 'b', data: [{ x: 1, y: 30 }, { x: 2, y: 40 }] },
  ])
  assert.deepEqual(rows, [
    { x: 1, s0: 10, s1: 30 },
    { x: 2, s0: 20, s1: 40 },
  ])
  assert.deepEqual(keys.map((k) => k.name), ['a', 'b'])
})

test('a sparse series gets nulls at the x values it lacks', () => {
  // The system-graph case: a straight line stored as two endpoints alongside a
  // curve sampled at every step.
  const { rows } = mergeSeries([
    { name: 'line', data: [{ x: 0, y: 0 }, { x: 3, y: 3 }] },
    { name: 'curve', data: [{ x: 0, y: 4 }, { x: 1, y: 4.2 }, { x: 2, y: 4.5 }, { x: 3, y: 4.8 }] },
  ])
  assert.deepEqual(rows, [
    { x: 0, s0: 0, s1: 4 },
    { x: 1, s0: null, s1: 4.2 },
    { x: 2, s0: null, s1: 4.5 },
    { x: 3, s0: 3, s1: 4.8 },
  ])
})

test('numeric x values are sorted, categorical ones keep their order', () => {
  const numeric = mergeSeries([{ name: 'n', data: [{ x: 5, y: 1 }, { x: 1, y: 2 }, { x: 3, y: 3 }] }])
  assert.deepEqual(numeric.rows.map((r) => r.x), [1, 3, 5])
  assert.equal(numeric.isNumeric, true)

  const categorical = mergeSeries([
    { name: 'c', data: [{ x: 'current', y: 1 }, { x: 'extreme change', y: 2 }, { x: 'moderate', y: 3 }] },
  ])
  assert.deepEqual(categorical.rows.map((r) => r.x), ['current', 'extreme change', 'moderate'])
  assert.equal(categorical.isNumeric, false, 'category order must not be re-sorted')
})

test('mergeSeries copes with missing or empty input', () => {
  assert.deepEqual(mergeSeries([]).rows, [])
  assert.deepEqual(mergeSeries(undefined).rows, [])
  assert.deepEqual(mergeSeries([{ name: 'empty' }]).rows, [])
})

test('curvesToSeries renames points to data', () => {
  const series = curvesToSeries([{ name: 'line', kind: 'linear', points: [{ x: 0, y: 1 }] }])
  assert.deepEqual(series, [{ name: 'line', data: [{ x: 0, y: 1 }] }])
  assert.deepEqual(curvesToSeries(undefined), [])
})

// --------------------------------------------------------------------------
// line of best fit
// --------------------------------------------------------------------------

test('the best-fit line spans the full x range of the points', () => {
  const points = [{ x: 1, y: 1.5 }, { x: 5, y: 4.2 }, { x: 9, y: 10 }]
  const fit = bestFitEndpoints(points, { slope: 1.1, intercept: 0.2 })
  // Rounded: these are floating-point products, not exact decimals.
  assert.deepEqual(
    fit.map((p) => ({ x: p.x, y: round(p.y) })),
    [
      { x: 1, y: 1.3 },
      { x: 9, y: 10.1 },
    ],
  )
})

test('a scatter with no fit returns null rather than a bogus line', () => {
  assert.equal(bestFitEndpoints([{ x: 1, y: 1 }], null), null)
  assert.equal(bestFitEndpoints([], { slope: 1, intercept: 0 }), null)
})

// --------------------------------------------------------------------------
// triangle geometry
// --------------------------------------------------------------------------

test('the right triangle satisfies cos(x) = adjacent / hypotenuse', () => {
  const { opposite, angleDeg } = rightTriangleGeometry({ adjacent: 11, hypotenuse: 28 })
  assert.equal(round(opposite), round(Math.sqrt(28 ** 2 - 11 ** 2)))
  assert.equal(round(Math.cos((angleDeg * Math.PI) / 180)), round(11 / 28))
  assert.equal(round(angleDeg, 1), 66.9, 'acos(11/28) is 66.88 degrees')
})

test('Pythagoras holds for the drawn triangle', () => {
  const { adjacent, opposite, hypotenuse } = rightTriangleGeometry({ adjacent: 3, hypotenuse: 5 })
  assert.equal(round(opposite), 4)
  assert.equal(round(adjacent ** 2 + opposite ** 2), round(hypotenuse ** 2))
})

test('a degenerate triangle does not produce NaN', () => {
  const bad = rightTriangleGeometry({ adjacent: 30, hypotenuse: 10 })
  assert.equal(bad.opposite, 0, 'adjacent longer than the hypotenuse clamps to zero')
  assert.ok(Number.isFinite(bad.angleDeg))
})

// --------------------------------------------------------------------------
// axis domains
// --------------------------------------------------------------------------

test('paddedDomain brackets the data with headroom', () => {
  const [min, max] = paddedDomain([0, 10])
  assert.ok(min < 0 && max > 10)
})

test('paddedDomain ignores nulls from sparse series', () => {
  const [min, max] = paddedDomain([null, 5, null, 15])
  assert.ok(min < 5 && max > 15)
})

test('paddedDomain falls back to auto when there is nothing numeric', () => {
  assert.deepEqual(paddedDomain([null, undefined]), ['auto', 'auto'])
})

// --------------------------------------------------------------------------
// against the real bank
// --------------------------------------------------------------------------

const BANK = JSON.parse(
  readFileSync(new URL('../src/data/questions.json', import.meta.url), 'utf8'),
)
const withVisuals = BANK.filter((q) => q.visual)

test('the bank carries the expected visuals', () => {
  assert.equal(withVisuals.length, 28)
  const types = {}
  for (const q of withVisuals) types[q.visual.type] = (types[q.visual.type] ?? 0) + 1
  assert.deepEqual(types, {
    line_chart: 9,
    table: 8,
    bar_chart: 4,
    scatter_chart: 2,
    system_graph: 2,
    dot_plot: 1,
    triangle_diagram: 1,
    parallel_lines_diagram: 1,
  })
})

test('every generated visual explains itself and every faithful one does not need to', () => {
  for (const question of withVisuals) {
    if (question.visual.generated) {
      assert.ok(
        question.visual.note && question.visual.note.length > 30,
        `${question.id} is generated but carries no explanatory note`,
      )
    }
  }
  const generated = withVisuals.filter((q) => q.visual.generated)
  assert.equal(generated.length, 14)
})

test('every visual in the bank shapes into rows without throwing', () => {
  for (const question of withVisuals) {
    const visual = question.visual
    if (visual.series) {
      const { rows } = mergeSeries(visual.series)
      assert.ok(rows.length > 0, `${question.id} produced no rows`)
    }
    if (visual.curves) {
      const { rows } = mergeSeries(curvesToSeries(visual.curves))
      assert.ok(rows.length > 0, `${question.id} produced no rows`)
    }
    if (visual.points) {
      assert.ok(visual.points.length > 0, `${question.id} has an empty scatter`)
    }
  }
})

// --------------------------------------------------------------------------
// table number formatting
// --------------------------------------------------------------------------

test('a column keeps the precision of its most precise value', () => {
  // JSON turns 11.0 into 11; beside 4.9 it must still print as 11.0.
  const rows = [['Somewhat concentrated', 4.9], ['Evenly distributed', 11.0]]
  assert.equal(columnDecimals(rows, 1), 1)
  assert.equal(formatCell(11, 1), '11.0')
  assert.equal(formatCell(4.9, 1), '4.9')
})

test('whole-number columns are not given spurious decimals', () => {
  const rows = [['a', 3], ['b', 12]]
  assert.equal(columnDecimals(rows, 1), 0)
  assert.equal(formatCell(3, 0), '3')
})

test('text cells pass through untouched', () => {
  assert.equal(formatCell('Evenly distributed', 2), 'Evenly distributed')
  assert.equal(columnDecimals([['a', 'b']], 1), 0)
})

test('the real table column formats consistently', () => {
  const table = BANK.find((q) => q.id === 'pt5-rw-m2-016').visual
  const formatted = table.rows.map((row) =>
    row.map((cell, i) => formatCell(cell, columnDecimals(table.rows, i))),
  )
  assert.deepEqual(formatted[1].slice(1), ['11.0', '9.0', '7.9'])
})

// --------------------------------------------------------------------------
// dot plot
// --------------------------------------------------------------------------

test('dot plot columns stack repeated values', () => {
  const columns = dotPlotColumns([3, 3, 4, 5, 5, 5])
  assert.deepEqual(columns, [
    { value: 3, count: 2 },
    { value: 4, count: 1 },
    { value: 5, count: 3 },
  ])
})

test('dot plot keeps empty positions inside the range', () => {
  // A gap must still get a tick, otherwise the shape of the distribution lies.
  const columns = dotPlotColumns([1, 1, 4])
  assert.deepEqual(columns.map((c) => c.value), [1, 2, 3, 4])
  assert.deepEqual(columns.map((c) => c.count), [2, 0, 0, 1])
})

test('dot plot copes with no values', () => {
  assert.deepEqual(dotPlotColumns([]), [])
  assert.deepEqual(dotPlotColumns(undefined), [])
})

test("the bank's dot plot matches the comparison its question asks for", () => {
  const question = BANK.find((q) => q.visual?.type === 'dot_plot')
  const values = question.visual.values
  assert.equal(values.length, 15, 'the stem says 15 values')

  const sorted = [...values].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)]
  const range = sorted[sorted.length - 1] - sorted[0]

  // Data set B adds 56 to every value: median shifts, range does not.
  const shifted = sorted.map((v) => v + 56)
  const shiftedMedian = shifted[Math.floor(shifted.length / 2)]
  const shiftedRange = shifted[shifted.length - 1] - shifted[0]

  assert.equal(shiftedMedian, median + 56, 'median must increase')
  assert.equal(shiftedRange, range, 'range must be unchanged')
})

test('only genuinely numeric columns are treated as numeric', () => {
  const rows = [['Corn', 'yes', 15.1], ['Broccoli', 'no', 7.5]]
  assert.equal(isNumericColumn(rows, 0), false, 'labels')
  assert.equal(isNumericColumn(rows, 1), false, 'yes / no is not numeric')
  assert.equal(isNumericColumn(rows, 2), true)
  assert.equal(isNumericColumn([], 0), false)
})

test('percentage columns stored as text are not right-aligned as numbers', () => {
  const table = BANK.find((q) => q.id === 'rw-m1-15').visual
  assert.equal(isNumericColumn(table.rows, 1), false, '"20%" is text, not a number')
})
