import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from 'recharts'

import VisualFrame from './VisualFrame.jsx'
import { bestFitEndpoints, paddedDomain } from '../../lib/visualData.js'
import {
  ACCENT,
  AXIS_PROPS,
  CHART_HEIGHT,
  GRID,
  INITIAL_DIMENSION,
  MUTED,
  axisLabel,
} from './chartTheme.js'

/** scatter_chart: points, optionally with a line of best fit drawn through. */
export default function ScatterChartVisual({ visual }) {
  const points = visual.points ?? []
  const fit = bestFitEndpoints(points, visual.line_of_best_fit)

  return (
    <VisualFrame title={visual.title} generated={visual.generated}>
      <ResponsiveContainer
        width="100%"
        height={CHART_HEIGHT}
        initialDimension={INITIAL_DIMENSION}
      >
        <ScatterChart margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
          <CartesianGrid stroke={GRID} />
          <XAxis
            dataKey="x"
            type="number"
            domain={paddedDomain(points.map((p) => p.x))}
            label={axisLabel(visual.x_label, 'insideBottom')}
            {...AXIS_PROPS}
          />
          <YAxis
            dataKey="y"
            type="number"
            domain={paddedDomain(points.map((p) => p.y))}
            label={axisLabel(visual.y_label, 'insideLeft')}
            {...AXIS_PROPS}
          />
          <Tooltip cursor={{ stroke: MUTED, strokeDasharray: '3 3' }} />

          {/* The fit is drawn as a straight reference segment so it stays a true
              line rather than joining the plotted points. */}
          {fit && (
            <ReferenceLine
              segment={fit}
              stroke={ACCENT}
              strokeWidth={2}
              strokeDasharray="6 4"
              ifOverflow="extendDomain"
            />
          )}

          <Scatter data={points} fill={ACCENT} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
    </VisualFrame>
  )
}
