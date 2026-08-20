import VisualFrame from './VisualFrame.jsx'
import { dotPlotColumns } from '../../lib/visualData.js'
import { ACCENT, INK, MUTED } from './chartTheme.js'

/**
 * dot_plot: one dot per data value, stacked over a labelled number line.
 *
 * Hand-drawn SVG rather than recharts — recharts has no dot-plot primitive, and
 * faking one with a scatter chart would give the dots arbitrary y positions and
 * a y axis that means nothing. Counting is the whole point of this figure, so
 * the dots are drawn on an even pitch and every value in range gets a tick,
 * including ones with no dots.
 */
const DOT_R = 5
const DOT_PITCH = 14
const AXIS_Y_PAD = 34
const MIN_HEIGHT = 150

export default function DotPlotVisual({ visual }) {
  const columns = dotPlotColumns(visual.values)
  if (columns.length === 0) return null

  const tallest = Math.max(...columns.map((c) => c.count))
  const width = Math.max(320, columns.length * 34 + 60)
  const height = Math.max(MIN_HEIGHT, tallest * DOT_PITCH + AXIS_Y_PAD + 44)

  const left = 30
  const step = (width - left * 2) / Math.max(columns.length - 1, 1)
  const axisY = height - AXIS_Y_PAD
  const xOf = (i) => left + i * step

  const total = columns.reduce((sum, c) => sum + c.count, 0)

  return (
    <VisualFrame
      title={visual.title}
      generated={visual.generated}
      label={`Dot plot of ${total} values`}
    >
      <svg
        className="visual__svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Dot plot of ${total} values: ${columns
          .filter((c) => c.count > 0)
          .map((c) => `${c.count} at ${c.value}`)
          .join(', ')}`}
      >
        {/* Number line */}
        <line x1={left - 14} y1={axisY} x2={width - left + 14} y2={axisY} stroke={INK} strokeWidth="1.5" />

        {columns.map((column, i) => (
          <g key={column.value}>
            <line
              x1={xOf(i)}
              y1={axisY}
              x2={xOf(i)}
              y2={axisY + 5}
              stroke={MUTED}
              strokeWidth="1.5"
            />
            <text
              x={xOf(i)}
              y={axisY + 20}
              fill={MUTED}
              fontSize="12"
              textAnchor="middle"
            >
              {column.value}
            </text>

            {Array.from({ length: column.count }, (_, row) => (
              <circle
                key={row}
                cx={xOf(i)}
                cy={axisY - 10 - row * DOT_PITCH}
                r={DOT_R}
                fill={ACCENT}
              />
            ))}
          </g>
        ))}

        {visual.x_label && (
          <text
            x={width / 2}
            y={height - 6}
            fill={MUTED}
            fontSize="12"
            textAnchor="middle"
          >
            {visual.x_label}
          </text>
        )}
      </svg>
    </VisualFrame>
  )
}
