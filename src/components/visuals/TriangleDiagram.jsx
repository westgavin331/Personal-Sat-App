import VisualFrame from './VisualFrame.jsx'
import { rightTriangleGeometry } from '../../lib/visualData.js'
import { ACCENT, INK, MUTED } from './chartTheme.js'

/**
 * triangle_diagram: a right triangle drawn to scale from the two given sides.
 *
 * Inline SVG rather than recharts — this is a geometric figure, not plotted
 * data. Drawing it to scale matters: the angle these questions ask about is
 * defined by cos(x) = adjacent / hypotenuse, so a figure with the wrong
 * proportions would mislead.
 *
 * Layout, for right_angle_at "bottom-left":
 *   A bottom-left  (the right angle)
 *   B bottom-right (angle x, between the adjacent side and the hypotenuse)
 *   C top-left     (opposite end of the vertical leg)
 */
export default function TriangleDiagram({ visual }) {
  const adjacent = visual.sides?.adjacent_to_x ?? 0
  const hypotenuse = visual.sides?.hypotenuse ?? 0
  const { opposite } = rightTriangleGeometry({ adjacent, hypotenuse })

  const label = visual.unknown_angle_label ?? 'x'
  const width = 340
  const height = 250
  const pad = 46

  // Scale so the longer leg fills the box, keeping both legs to one scale.
  const scale = Math.min((width - pad * 2) / (adjacent || 1), (height - pad * 2) / (opposite || 1))
  const legX = adjacent * scale
  const legY = opposite * scale

  const a = { x: pad, y: height - pad } // right angle
  const b = { x: pad + legX, y: height - pad } // angle x
  const c = { x: pad, y: height - pad - legY }

  const tick = 14

  return (
    <VisualFrame
      title={visual.title}
      generated={visual.generated}
      label={`Right triangle with adjacent side ${adjacent} and hypotenuse ${hypotenuse}`}
    >
      <svg
        className="visual__svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Right triangle: side ${adjacent} adjacent to angle ${label}, hypotenuse ${hypotenuse}`}
      >
        <polygon
          points={`${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y}`}
          fill="rgba(26,79,214,0.06)"
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Right-angle square at A */}
        <polyline
          points={`${a.x + tick},${a.y} ${a.x + tick},${a.y - tick} ${a.x},${a.y - tick}`}
          fill="none"
          stroke={MUTED}
          strokeWidth="1.5"
        />

        {/* Arc marking angle x at B */}
        <path
          d={`M ${b.x - 30} ${b.y} A 30 30 0 0 1 ${b.x - 30 * Math.cos(Math.atan2(legY, legX))} ${
            b.y - 30 * Math.sin(Math.atan2(legY, legX))
          }`}
          fill="none"
          stroke={ACCENT}
          strokeWidth="2"
        />
        <text x={b.x - 46} y={b.y - 12} fill={ACCENT} fontSize="15" fontWeight="700">
          {label}°
        </text>

        {/* Side lengths */}
        <text x={(a.x + b.x) / 2} y={a.y + 22} fill={INK} fontSize="14" textAnchor="middle">
          {adjacent}
        </text>
        <text
          x={(b.x + c.x) / 2 + 14}
          y={(b.y + c.y) / 2 - 6}
          fill={INK}
          fontSize="14"
          textAnchor="middle"
        >
          {hypotenuse}
        </text>
      </svg>
    </VisualFrame>
  )
}
