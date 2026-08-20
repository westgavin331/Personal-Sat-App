import BarChartVisual from './BarChartVisual.jsx'
import DotPlotVisual from './DotPlotVisual.jsx'
import LineChartVisual from './LineChartVisual.jsx'
import ParallelLinesDiagram from './ParallelLinesDiagram.jsx'
import ScatterChartVisual from './ScatterChartVisual.jsx'
import SystemGraphVisual from './SystemGraphVisual.jsx'
import TableVisual from './TableVisual.jsx'
import TriangleDiagram from './TriangleDiagram.jsx'

// Every visual type present in the question bank. A type with no entry here
// renders nothing rather than breaking the question — tests assert that every
// type actually used in the bank is covered, so an unhandled one fails loudly
// in CI instead of silently in front of a student.
const RENDERERS = {
  line_chart: LineChartVisual,
  dot_plot: DotPlotVisual,
  bar_chart: BarChartVisual,
  scatter_chart: ScatterChartVisual,
  system_graph: SystemGraphVisual,
  table: TableVisual,
  triangle_diagram: TriangleDiagram,
  parallel_lines_diagram: ParallelLinesDiagram,
}

export const SUPPORTED_VISUAL_TYPES = Object.keys(RENDERERS)

export default function QuestionVisual({ visual }) {
  if (!visual?.type) return null

  const Renderer = RENDERERS[visual.type]
  if (!Renderer) return null

  return <Renderer visual={visual} />
}
