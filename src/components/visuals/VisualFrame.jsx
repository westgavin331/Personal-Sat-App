/**
 * Shared shell around every question visual: a title and a consistent bordered
 * box, plus a quiet marker when the graphic was reconstructed rather than taken
 * from the official test.
 *
 * Deliberately does NOT render `visual.note` or `visual.answer_choice_series`.
 * Those are authoring metadata and most of them state the correct answer
 * outright ("Reconstructed with exactly 4 points lying above the line of best
 * fit … matching the correct answer of 4"). Showing either would spoil the
 * question.
 */
export default function VisualFrame({ title, generated, label, children }) {
  return (
    <figure className="visual" role="group" aria-label={label || title || 'Question figure'}>
      {title && <figcaption className="visual__title">{title}</figcaption>}
      <div className="visual__body">{children}</div>
      {generated && (
        <p className="visual__badge" title="Redrawn from a description of the original figure">
          Reconstructed figure
        </p>
      )}
    </figure>
  )
}
