import { SECTIONS, TIER_LABELS, domainLabel, sectionLabel } from '../lib/constants.js'
import { domainBreakdown, sessionStats } from '../lib/stats.js'

/**
 * End-of-session recap. Deliberately plain numbers, no charts — a full progress
 * dashboard is out of scope for v1 (spec section 7); the attempt log keeps
 * accumulating so one can be built later.
 */
export default function SummaryScreen({ state, section, history, onResume, onHome }) {
  const target = SECTIONS[section].targetSeconds
  const stats = sessionStats(history, target)
  const rows = domainBreakdown(state, section, history)

  return (
    <div className="screen">
      <div className="screen__inner">
        <p className="screen__eyebrow">Session complete</p>
        <h1 className="screen__title">{sectionLabel(section)}</h1>

        {stats.answered === 0 ? (
          <p className="screen__lede">
            You ended this session before answering anything.
          </p>
        ) : (
          <>
            <p className="screen__lede">
              Here is how this session went. Your difficulty levels and history are
              saved, so the next session picks up where this one left off.
            </p>

            <div className="panel">
              <div className="statgrid">
                <div>
                  <div className="stat__value">{stats.answered}</div>
                  <div className="stat__label">Questions answered</div>
                </div>
                <div>
                  <div className="stat__value">
                    {stats.correct}/{stats.answered}
                  </div>
                  <div className="stat__label">Correct</div>
                </div>
                <div>
                  <div className="stat__value">{stats.accuracy ?? '—'}%</div>
                  <div className="stat__label">Accuracy</div>
                </div>
                {stats.skipped > 0 && (
                  <div>
                    <div className="stat__value">{stats.skipped}</div>
                    <div className="stat__label">Skipped (not scored)</div>
                  </div>
                )}
                <div>
                  <div className="stat__value">{stats.avgTime}s</div>
                  <div className="stat__label">
                    Avg time · target ~{target}s
                    {stats.paceDelta !== null && (
                      <>
                        {' '}
                        ({stats.paceDelta > 0 ? '+' : ''}
                        {stats.paceDelta}s)
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="panel">
              <p className="panel__title">By content area</p>
              <table className="breakdown">
                <thead>
                  <tr>
                    <th>Content area</th>
                    <th className="num">Answered</th>
                    <th className="num">Correct</th>
                    <th className="num">Now at</th>
                    <th className="num">Comes up</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.domain}>
                      <td>
                        {domainLabel(row.domain)}
                        {row.skipped > 0 && (
                          <span className="breakdown__note"> · {row.skipped} skipped</span>
                        )}
                      </td>
                      <td className="num">{row.answered || '—'}</td>
                      <td className="num">
                        {row.answered ? `${row.correct} (${row.accuracy}%)` : '—'}
                      </td>
                      <td className="num">
                        <span className="tierpill">{TIER_LABELS[row.tier]}</span>
                      </td>
                      <td className="num">
                        <span className={`focuspill focuspill--${row.focus.split(' ')[0].toLowerCase()}`}>
                          {row.focus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="footnote" style={{ marginTop: 14 }}>
                “Now at” is the difficulty level you have worked up to in each area;
                it carries over between sessions. “Comes up” is how often that area
                is currently being served — areas you have been missing recently
                appear more often, up to about twice as often as your strongest.
              </p>
            </div>
          </>
        )}

        <div className="screen__actions">
          <button type="button" className="btn btn--primary" onClick={onResume}>
            Keep practising
          </button>
          <button type="button" className="btn btn--ghost" onClick={onHome}>
            Back to start
          </button>
        </div>
      </div>
    </div>
  )
}
