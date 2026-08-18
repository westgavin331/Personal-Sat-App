import { useEffect, useRef, useState } from 'react'

// Desmos graphing calculator, the same engine Bluebook embeds.
//
// This is a docked pane, not a floating window: it sits in the layout to the
// left of the question and the question column reflows into whatever space is
// left. Width is controlled by the divider beside it (see PaneDivider); height
// is simply the full height of the work area, which is why there is no vertical
// resize.
//
// This is the app's only runtime dependency on the network. The script is
// fetched lazily the first time the calculator is opened, so everything else
// keeps working offline; if the fetch fails, the pane says so instead of
// showing an empty box.
//
// API KEY: this is the public demo key from Desmos's own documentation, which
// is fine for personal use. For anything beyond that, request a free key at
// https://www.desmos.com/api and replace the value below.
const DESMOS_API_KEY = 'dcb31709b452b1cf9dc26972add0fda6'
const DESMOS_SRC = `https://www.desmos.com/api/v1.11/calculator.js?apiKey=${DESMOS_API_KEY}`

// Shared across mounts so the 4 MB script is only ever requested once.
let loaderPromise = null

function loadDesmos() {
  if (window.Desmos) return Promise.resolve(window.Desmos)

  if (!loaderPromise) {
    loaderPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = DESMOS_SRC
      script.async = true
      script.onload = () =>
        window.Desmos
          ? resolve(window.Desmos)
          : reject(new Error('Desmos loaded but did not initialise'))
      script.onerror = () => {
        loaderPromise = null // allow a retry on the next open
        reject(new Error('Could not reach desmos.com'))
      }
      document.head.appendChild(script)
    })
  }

  return loaderPromise
}

export default function Calculator({ open, width, onClose }) {
  const graphRef = useRef(null)
  const instanceRef = useRef(null)
  const [status, setStatus] = useState('loading') // loading | ready | error

  // Create the calculator once, then keep it alive: the pane is hidden rather
  // than unmounted so expressions survive moving between questions.
  useEffect(() => {
    let cancelled = false

    loadDesmos()
      .then((Desmos) => {
        if (cancelled || !graphRef.current || instanceRef.current) return
        instanceRef.current = Desmos.GraphingCalculator(graphRef.current, {
          expressionsCollapsed: false,
          border: false,
        })
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
      instanceRef.current?.destroy()
      instanceRef.current = null
    }
  }, [])

  // Desmos measures its container when it is built and does not track later
  // changes on its own, so it needs a nudge whenever the pane becomes visible
  // or the divider changes its width.
  useEffect(() => {
    if (open && status === 'ready') instanceRef.current?.resize()
  }, [open, width, status])

  return (
    <aside
      className="calcpane"
      style={{ display: open ? 'flex' : 'none', width }}
      aria-label="Graphing calculator"
      aria-hidden={!open}
    >
      <div className="calcpane__bar">
        <span className="calcpane__title">Calculator</span>
        <button
          type="button"
          className="calcpane__close"
          onClick={onClose}
          aria-label="Close calculator"
        >
          ✕
        </button>
      </div>

      <div className="calcpane__body">
        <div ref={graphRef} className="calcpane__graph" />

        {status !== 'ready' && (
          <div className="calcpane__overlay">
            {status === 'loading' ? (
              'Loading calculator…'
            ) : (
              <>
                <strong>Calculator unavailable</strong>
                <span>
                  The Desmos calculator loads from desmos.com and needs an internet
                  connection. Close and reopen this panel to try again.
                </span>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  )
}
