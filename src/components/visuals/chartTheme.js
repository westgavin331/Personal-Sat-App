// Shared chart styling. Recharts needs concrete colour values rather than CSS
// variables, so these mirror the tokens in styles.css by hand.

export const SERIES_COLORS = ['#1a4fd6', '#0b7a43', '#b3261e', '#8a5a00']
export const INK = '#1b1b1f'
export const MUTED = '#5c626d'
export const GRID = '#e6e8ec'
export const LINE = '#cfd3da'
export const ACCENT = '#1a4fd6'

export const CHART_HEIGHT = 260

/* Seeds ResponsiveContainer so the chart paints immediately at a sensible size
   instead of flashing empty while it measures its parent. The real width is
   picked up on the first measurement. */
export const INITIAL_DIMENSION = { width: 560, height: CHART_HEIGHT }

export const AXIS_PROPS = {
  stroke: MUTED,
  tick: { fill: MUTED, fontSize: 12 },
  tickLine: { stroke: LINE },
  axisLine: { stroke: LINE },
}

export const seriesColor = (index) => SERIES_COLORS[index % SERIES_COLORS.length]

/** Axis label config shared by the numeric charts. */
export const axisLabel = (value, position) =>
  value ? { value, position, fill: MUTED, fontSize: 12 } : undefined
