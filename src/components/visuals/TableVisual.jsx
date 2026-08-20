import VisualFrame from './VisualFrame.jsx'
import { columnDecimals, formatCell, isNumericColumn } from '../../lib/visualData.js'

/**
 * table: plain tabular data. Recharts has nothing to offer here — a real
 * <table> is both more accurate and more accessible than any chart rendering.
 */
export default function TableVisual({ visual }) {
  const columns = visual.columns ?? []
  const rows = visual.rows ?? []
  const decimals = columns.map((_, i) => columnDecimals(rows, i))
  // Only genuinely numeric columns are right-aligned; a "yes / no" column reads
  // wrong flushed right.
  const numeric = columns.map((_, i) => isNumericColumn(rows, i))

  return (
    <VisualFrame title={visual.title} generated={visual.generated}>
      <div className="visual__tablewrap">
        <table className="visual__table">
          <thead>
            <tr>
              {columns.map((column, i) => (
                <th key={i} scope="col" className={numeric[i] ? 'num' : ''}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) =>
                  c === 0 ? (
                    <th key={c} scope="row">
                      {cell}
                    </th>
                  ) : (
                    <td key={c} className={numeric[c] ? 'num' : ''}>
                      {formatCell(cell, decimals[c])}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </VisualFrame>
  )
}
