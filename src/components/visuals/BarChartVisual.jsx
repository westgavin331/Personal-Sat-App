import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import VisualFrame from './VisualFrame.jsx'
import { mergeSeries } from '../../lib/visualData.js'
import { AXIS_PROPS, CHART_HEIGHT, GRID, INITIAL_DIMENSION, axisLabel, seriesColor } from './chartTheme.js'

/** bar_chart: grouped bars over categorical x values. */
export default function BarChartVisual({ visual }) {
  const { rows, keys } = mergeSeries(visual.series)

  return (
    <VisualFrame title={visual.title} generated={visual.generated}>
      <ResponsiveContainer
        width="100%"
        height={CHART_HEIGHT}
        initialDimension={INITIAL_DIMENSION}
      >
        <BarChart data={rows} margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="x"
            type="category"
            label={axisLabel(visual.x_label, 'insideBottom')}
            {...AXIS_PROPS}
          />
          <YAxis label={axisLabel(visual.y_label, 'insideLeft')} {...AXIS_PROPS} />
          <Tooltip cursor={{ fill: GRID }} />
          {keys.length > 1 && <Legend verticalAlign="top" height={28} />}
          {keys.map((entry, i) => (
            <Bar
              key={entry.key}
              dataKey={entry.key}
              name={entry.name}
              fill={seriesColor(i)}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </VisualFrame>
  )
}
