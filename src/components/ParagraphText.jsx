import MathText from './MathText.jsx'
import { parseBlocks } from '../lib/textBlocks.js'

// Renders text that uses \n\n as paragraph breaks (spec section 1).
// Single newlines are kept inside a paragraph, which matters for the few
// questions whose stem holds a short table or a line-per-item list.
//
// Lines beginning with a bullet character become a real list, so the research
// notes questions read the way they do in Bluebook. Every run of text goes
// through MathText so `^` exponent notation renders as a superscript.

export default function ParagraphText({ text, className }) {
  const blocks = parseBlocks(text)

  return (
    <div className={className}>
      {blocks.map((block, i) =>
        block.type === 'list' ? (
          <ul key={i} className="notes">
            {block.items.map((item, j) => (
              <li key={j} className="notes__item">
                <MathText text={item} />
              </li>
            ))}
          </ul>
        ) : (
          <p key={i} style={{ whiteSpace: 'pre-line' }}>
            <MathText text={block.text} />
          </p>
        ),
      )}
    </div>
  )
}
