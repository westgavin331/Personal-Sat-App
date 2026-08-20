import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import VisualFrame from './VisualFrame.jsx'
import { curvesToSeries, mergeSeries, paddedDomain } from '../../lib/visualData.js'
import {
  AXIS_PROPS,
  CHART_HEIGHT,
  GRID,
  INITIAL_DIMENSION,
  INK,
  axisLabel,
  seriesColor,
} from './chartTheme.js'

/**
 * system_graph: two or more curves on one set of axes, with their intersection
 * marked — the point these questions ask you to read off.
 *
 * Curves carry different numbers of points (a straight line is stored as its
 * two endpoints while a curve has seven), so the merged rows are sparse and the
 * lines rely on `connectNulls` to span the full axis.
 */
export default function SystemGraphVisual({ visual }) {
  const { rows, keys } = mergeSeries(curvesToSeries(visual.curves))
  const highlight = visual.highlight_point

  const xValues = rows.map((row) => row.x)
  const yValues = rows.flatMap((row) => keys.map((k) => row[k.key]))
  if (highlight) {
    xValues.push(highlight.x)
    yValues.push(highlight.y)
  }

  // A straight line stored as two endpoints must be drawn straight, not
  // smoothed through the intermediate x values it has no data for.
  const curveKind = (index) =>
    visual.curves?.[index]?.kind === 'linear' ? 'linear' : 'monotone'

  return (
    <VisualFrame title={visual.title} generated={visual.generated}>
      <ResponsiveContainer
        width="100%"
        height={CHART_HEIGHT}
        initialDimension={INITIAL_DIMENSION}
      >
        <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
          <CartesianGrid stroke={GRID} />
          <XAxis
            dataKey="x"
            type="number"
            domain={paddedDomain(xValues)}
            label={axisLabel(visual.x_label, 'insideBottom')}
            {...AXIS_PROPS}
          />
          <YAxis
            domain={paddedDomain(yValues)}
            label={axisLabel(visual.y_label, 'insideLeft')}
            {...AXIS_PROPS}
          />
          <Tooltip />
          <Legend verticalAlign="top" height={28} />

          {keys.map((entry, i) => (
            <Line
              key={entry.key}
              type={curveKind(i)}
              dataKey={entry.key}
              name={entry.name}
              stroke={seriesColor(i)}
              strokeWidth={2}
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
          ))}

          {highlight && (
            <ReferenceDot
              x={highlight.x}
              y={highlight.y}
              r={5}
              fill={INK}
              stroke="#fff"
              strokeWidth={2}
              isFront
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </VisualFrame>
  )
}
