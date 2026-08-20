// Parses the plain-text exponent notation used in the question bank ("12x^3")
// into tokens the UI renders as real superscripts (12x³).
//
// Four forms appear in the data, and the tricky part is knowing where the
// exponent stops:
//
//   x^2, x^45           digits           -> the whole run of digits
//   a^x, a*x^b          a single letter  -> just that letter
//   x^(1/5), x^((6/4)t) parenthesised    -> everything inside, parens dropped
//   x^2-24x             exponent then maths -> only the 2 is raised
//
// A caret that fits none of these (a stray "^", "^ ", "^()") is left alone as
// literal text rather than guessed at.
//
// This is a hand-written scan rather than one regex because parenthesised
// exponents nest — "(1.04)^((6/4)t)" is real data — and a regex cannot match
// balanced brackets.

const DIGIT = /\d/
const LETTER = /[A-Za-z]/
const SIGN = '-−+'

/**
 * Read the exponent that starts at `start` (the character after the caret).
 * Returns { value, end } or null when what follows is not an exponent.
 */
function readExponent(source, start) {
  if (start >= source.length) return null

  const first = source[start]

  // Parenthesised: consume up to the matching close bracket.
  if (first === '(') {
    let depth = 0
    for (let i = start; i < source.length; i++) {
      if (source[i] === '(') depth += 1
      else if (source[i] === ')') {
        depth -= 1
        if (depth === 0) {
          const inner = source.slice(start + 1, i)
          return inner.length > 0 ? { value: inner, end: i + 1 } : null
        }
      }
    }
    return null // never closed — leave the caret alone
  }

  // Optionally signed run of digits. The sign only counts directly after the
  // caret, so "x^2-3" raises the 2 and leaves "-3" on the baseline.
  let i = start
  if (SIGN.includes(source[i])) i += 1
  const digitsStart = i
  while (i < source.length && DIGIT.test(source[i])) i += 1
  if (i > digitsStart) return { value: source.slice(start, i), end: i }

  // A single letter, as in a^x.
  if (LETTER.test(first)) return { value: first, end: start + 1 }

  return null
}

/**
 * Split text into an ordered list of tokens:
 *   { type: 'text', value } | { type: 'sup', value }
 * Concatenating every value reproduces the input, minus the carets and the
 * parentheses around a parenthesised exponent.
 */
export function parseExponents(text) {
  const source = String(text ?? '')
  const tokens = []
  let pending = ''

  const flush = () => {
    if (pending) {
      tokens.push({ type: 'text', value: pending })
      pending = ''
    }
  }

  let i = 0
  while (i < source.length) {
    if (source[i] !== '^') {
      pending += source[i]
      i += 1
      continue
    }

    const exponent = readExponent(source, i + 1)
    if (!exponent) {
      pending += '^' // not an exponent; keep the caret as written
      i += 1
      continue
    }

    flush()
    tokens.push({ type: 'sup', value: exponent.value })
    i = exponent.end
  }

  flush()
  return tokens
}

/** True when the text contains at least one exponent worth rendering. */
export function hasExponent(text) {
  return parseExponents(text).some((token) => token.type === 'sup')
}
