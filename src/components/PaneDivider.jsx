import { useCallback, useRef } from 'react'

// Draggable divider between the calculator pane and the question column.
//
// Reports the width the left pane should become; the parent clamps it, so this
// component never needs to know the limits. Keyboard-operable as well as
// draggable — it is a focusable separator, so arrow keys nudge it.

const KEY_STEP = 24

export default function PaneDivider({ width, onResize, min, max }) {
  const dragRef = useRef(null)

  const onPointerDown = useCallback(
    (event) => {
      if (event.button !== 0) return
      dragRef.current = { startX: event.clientX, startWidth: width }
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    [width],
  )

  const onPointerMove = useCallback(
    (event) => {
      const drag = dragRef.current
      if (!drag) return
      onResize(drag.startWidth + (event.clientX - drag.startX))
    },
    [onResize],
  )

  const endDrag = useCallback((event) => {
    dragRef.current = null
    event.currentTarget.releasePointerCapture?.(event.pointerId)
  }, [])

  const onKeyDown = useCallback(
    (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        onResize(width - KEY_STEP)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        onResize(width + KEY_STEP)
      } else if (event.key === 'Home') {
        event.preventDefault()
        onResize(min)
      } else if (event.key === 'End') {
        event.preventDefault()
        onResize(max)
      }
    },
    [width, onResize, min, max],
  )

  return (
    <div
      className="pane-divider"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize calculator"
      aria-valuenow={Math.round(width)}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={onKeyDown}
    >
      <span className="pane-divider__grip" aria-hidden="true" />
    </div>
  )
}
