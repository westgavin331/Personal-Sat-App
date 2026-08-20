import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import VisualFrame from './VisualFrame.jsx'
import { mergeSeries, paddedDomain } from '../../lib/visualData.js'
import { AXIS_PROPS, CHART_HEIGHT, GRID, INITIAL_DIMENSION, axisLabel, seriesColor } from './chartTheme.js'

/** line_chart: one or more series over a shared x axis. */
export default function LineChartVisual({ visual }) {
  const { rows, keys, isNumeric } = mergeSeries(visual.series)
  const yValues = rows.flatMap((row) => keys.map((k) => row[k.key]))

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
            type={isNumeric ? 'number' : 'category'}
            domain={isNumeric ? ['dataMin', 'dataMax'] : undefined}
            label={axisLabel(visual.x_label, 'insideBottom')}
            {...AXIS_PROPS}
          />
          <YAxis
            domain={paddedDomain(yValues)}
            label={axisLabel(visual.y_label, 'insideLeft')}
            {...AXIS_PROPS}
          />
          <Tooltip />
          {keys.length > 1 && <Legend verticalAlign="top" height={28} />}
          {keys.map((entry, i) => (
            <Line
              key={entry.key}
              type="monotone"
              dataKey={entry.key}
              name={entry.name}
              stroke={seriesColor(i)}
              strokeWidth={2}
              dot={{ r: 2.5 }}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </VisualFrame>
  )
}
