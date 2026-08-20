import { Fragment } from 'react'
import { parseExponents } from '../lib/mathText.js'

/**
 * Renders question text with `^` exponent notation as real superscripts
 * (12x^3 -> 12x³). Everything else passes through untouched.
 *
 * Text runs render as bare strings inside fragments so no extra elements end
 * up in the markup — `white-space: pre-line` on the surrounding paragraph keeps
 * working exactly as before.
 */
export default function MathText({ text }) {
  const tokens = parseExponents(text)

  return (
    <>
      {tokens.map((token, i) =>
        token.type === 'sup' ? (
          <sup key={i}>{token.value}</sup>
        ) : (
          <Fragment key={i}>{token.value}</Fragment>
        ),
      )}
    </>
  )
}
