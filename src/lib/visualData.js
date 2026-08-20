// Pure data shaping for question visuals. Kept out of the components so the
// maths (series alignment, best-fit endpoints, triangle geometry) can be tested
// without rendering anything.

/**
 * Fold several named series into the single row array recharts wants.
 *
 * Series keys are positional (`s0`, `s1`, …) because series names in the data
 * contain spaces and punctuation. Points missing from a series come through as
 * null, which recharts skips — charts render those with `connectNulls` so a
 * two-point straight line still spans a denser x axis (system graphs rely on
 * this: one curve has 7 points, the line only 2).
 */
export function mergeSeries(series) {
  const list = series ?? []
  const keys = list.map((entry, i) => ({ key: `s${i}`, name: entry.name }))
  const isNumeric = list.every((entry) =>
    (entry.data ?? []).every((point) => typeof point.x === 'number'),
  )

  const xs = []
  const seen = new Set()
  for (const entry of list) {
    for (const point of entry.data ?? []) {
      if (!seen.has(point.x)) {
        seen.add(point.x)
        xs.push(point.x)
      }
    }
  }
  if (isNumeric) xs.sort((a, b) => a - b)

  const rows = xs.map((x) => {
    const row = { x }
    list.forEach((entry, i) => {
      const match = (entry.data ?? []).find((point) => point.x === x)
      row[`s${i}`] = match ? match.y : null
    })
    return row
  })

  return { rows, keys, isNumeric }
}

/** system_graph curves use `points`; normalise them to the series shape. */
export function curvesToSeries(curves) {
  return (curves ?? []).map((curve) => ({ name: curve.name, data: curve.points ?? [] }))
}

/**
 * Two endpoints for a line of best fit, spanning the scatter's x range.
 * Returns null when the visual carries no fit.
 */
export function bestFitEndpoints(points, fit) {
  if (!fit || !points?.length) return null
  const xs = points.map((point) => point.x)
  const min = Math.min(...xs)
  const max = Math.max(...xs)
  const at = (x) => ({ x, y: fit.slope * x + fit.intercept })
  return [at(min), at(max)]
}

/**
 * Right triangle from the two sides the data gives. The angle is derived rather
 * than stored, so the drawing is geometrically true: cos(x) = adjacent /
 * hypotenuse, which is exactly the relationship these questions test.
 */
export function rightTriangleGeometry({ adjacent, hypotenuse }) {
  const opposite = Math.sqrt(Math.max(hypotenuse * hypotenuse - adjacent * adjacent, 0))
  const angleDeg = (Math.acos(Math.min(Math.max(adjacent / hypotenuse, -1), 1)) * 180) / Math.PI
  return { adjacent, opposite, hypotenuse, angleDeg }
}

/** Nice numeric axis bounds with a little breathing room. */
export function paddedDomain(values, padRatio = 0.08) {
  const numbers = values.filter((value) => typeof value === 'number' && Number.isFinite(value))
  if (numbers.length === 0) return ['auto', 'auto']
  const min = Math.min(...numbers)
  const max = Math.max(...numbers)
  const pad = (max - min || Math.abs(max) || 1) * padRatio
  return [min - pad, max + pad]
}

/**
 * Decimal places to show for a table column.
 *
 * JSON turns 11.0 into the number 11, which would print as "11" beside a "4.9"
 * in the same column and quietly change the significant figures the question
 * depends on. Taking the widest precision in the column restores the source
 * table's formatting.
 */
export function columnDecimals(rows, columnIndex) {
  let decimals = 0
  for (const row of rows ?? []) {
    const cell = row?.[columnIndex]
    if (typeof cell !== 'number' || !Number.isFinite(cell)) continue
    const text = String(cell)
    const dot = text.indexOf('.')
    if (dot !== -1) decimals = Math.max(decimals, text.length - dot - 1)
  }
  return decimals
}

/** Render a table cell, padding numbers to the column's precision. */
export function formatCell(cell, decimals) {
  if (typeof cell !== 'number' || !Number.isFinite(cell)) return cell
  return cell.toFixed(decimals)
}

/**
 * Stack a list of values into dot-plot columns.
 *
 * Returns one entry per distinct value across the full integer range spanned by
 * the data, so gaps in the middle still get a labelled tick with no dots above
 * it — a dot plot's shape is only readable if the empty positions are shown.
 */
export function dotPlotColumns(values) {
  const numbers = (values ?? []).filter((v) => typeof v === 'number' && Number.isFinite(v))
  if (numbers.length === 0) return []

  const min = Math.min(...numbers)
  const max = Math.max(...numbers)

  // Only fill the gaps when the values are whole numbers and the span is small
  // enough to label; otherwise just plot the distinct values present.
  const wholeNumbers = numbers.every((v) => Number.isInteger(v))
  const span = max - min
  const ticks =
    wholeNumbers && span <= 40
      ? Array.from({ length: span + 1 }, (_, i) => min + i)
      : [...new Set(numbers)].sort((a, b) => a - b)

  return ticks.map((value) => ({
    value,
    count: numbers.filter((v) => v === value).length,
  }))
}

/** True when a table column holds numbers, so it should be right-aligned. */
export function isNumericColumn(rows, columnIndex) {
  const cells = (rows ?? []).map((row) => row?.[columnIndex]).filter((cell) => cell != null)
  if (cells.length === 0) return false
  return cells.every((cell) => typeof cell === 'number' && Number.isFinite(cell))
}
