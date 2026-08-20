import VisualFrame from './VisualFrame.jsx'
import { ACCENT, INK, MUTED } from './chartTheme.js'

/**
 * parallel_lines_diagram: two parallel lines cut by a transversal, with one
 * angle given and one labelled unknown.
 *
 * Inline SVG rather than recharts. The unknown angle is placed according to
 * `angle_relationship` (corresponding angles sit in matching positions at the
 * two intersections; alternate angles sit on opposite sides) — the position is
 * the whole point of the question, so it is derived from the data rather than
 * hard-coded, and the angle's value is never printed.
 */
const LABEL_OFFSETS = {
  // Where the marked angle sits relative to its intersection point.
  corresponding: { known: { dx: 26, dy: -14 }, unknown: { dx: 26, dy: -14 } },
  alternate_interior: { known: { dx: 26, dy: -14 }, unknown: { dx: -34, dy: 22 } },
  alternate_exterior: { known: { dx: -34, dy: -14 }, unknown: { dx: 26, dy: 22 } },
  'co-interior': { known: { dx: 26, dy: -14 }, unknown: { dx: 26, dy: 22 } },
}

export default function ParallelLinesDiagram({ visual }) {
  const width = 360
  const height = 250
  const yM = 80
  const yN = 180
  const slant = 52 // horizontal run of the transversal between the two lines

  const xM = 150
  const xN = xM + slant * ((yN - yM) / 100)

  const offsets = LABEL_OFFSETS[visual.angle_relationship] ?? LABEL_OFFSETS.corresponding
  const knownLabel = `${visual.known_angle}°`
  const unknownLabel = `${visual.unknown_angle_label ?? 'x'}°`

  return (
    <VisualFrame
      title={visual.title}
      generated={visual.generated}
      label={`Parallel lines cut by a transversal, one angle ${knownLabel}`}
    >
      <svg
        className="visual__svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Parallel lines ${visual.line_m_label} and ${visual.line_n_label} cut by transversal ${visual.transversal_label}; one angle measures ${knownLabel} and the ${visual.angle_relationship} angle is labelled ${visual.unknown_angle_label}`}
      >
        {/* The two parallel lines */}
        <line x1="20" y1={yM} x2={width - 20} y2={yM} stroke={INK} strokeWidth="2" />
        <line x1="20" y1={yN} x2={width - 20} y2={yN} stroke={INK} strokeWidth="2" />

        {/* Transversal, extended past both lines */}
        <line
          x1={xM - slant * 0.8}
          y1={yM - 56}
          x2={xN + slant * 0.9}
          y2={yN + 56}
          stroke={MUTED}
          strokeWidth="2"
        />

        {/* Arrowheads marking the lines as parallel */}
        {[yM, yN].map((y) => (
          <polyline
            key={y}
            points={`${width - 54},${y - 6} ${width - 44},${y} ${width - 54},${y + 6}`}
            fill="none"
            stroke={INK}
            strokeWidth="1.5"
          />
        ))}

        {/* Line names */}
        <text x={width - 34} y={yM - 10} fill={INK} fontSize="14" fontStyle="italic">
          {visual.line_m_label}
        </text>
        <text x={width - 34} y={yN - 10} fill={INK} fontSize="14" fontStyle="italic">
          {visual.line_n_label}
        </text>
        <text x={xN + slant * 0.9 + 6} y={yN + 62} fill={MUTED} fontSize="14" fontStyle="italic">
          {visual.transversal_label}
        </text>

        {/* Intersection dots */}
        <circle cx={xM} cy={yM} r="3.5" fill={INK} />
        <circle cx={xN} cy={yN} r="3.5" fill={INK} />

        {/* The given angle and the unknown one */}
        <text
          x={xM + offsets.known.dx}
          y={yM + offsets.known.dy}
          fill={INK}
          fontSize="15"
          fontWeight="600"
        >
          {knownLabel}
        </text>
        <text
          x={xN + offsets.unknown.dx}
          y={yN + offsets.unknown.dy}
          fill={ACCENT}
          fontSize="15"
          fontWeight="700"
        >
          {unknownLabel}
        </text>
      </svg>
    </VisualFrame>
  )
}
