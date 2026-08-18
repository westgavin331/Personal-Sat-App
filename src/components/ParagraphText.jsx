// Renders text that uses \n\n as paragraph breaks (spec section 1).
// Single newlines are kept inside a paragraph, which matters for the few
// questions whose stem holds a short table or a line-per-item list.

export default function ParagraphText({ text, className }) {
  const paragraphs = String(text ?? '').split(/\n{2,}/)
  return (
    <div className={className}>
      {paragraphs.map((paragraph, i) => (
        <p key={i} style={{ whiteSpace: 'pre-line' }}>
          {paragraph}
        </p>
      ))}
    </div>
  )
}
