// Answer checking. Multiple choice is an id comparison; student-produced
// response needs a little numeric leniency (spec section 1).
//
// Scope, deliberately kept small per the spec's "don't over-engineer" note:
//   - exact text match after normalising whitespace
//   - numeric equality, so 1/5 is accepted for 0.2 and 15/17 for 45/51
//   - decimal truncation OR rounding of a repeating value, which is how the
//     real SAT scores answers like .882 / .8824 for 45/51. Requires 3+
//     significant digits so a lazy "0.9" doesn't pass.

const TOLERANCE = 1e-9

export function normalizeAnswer(raw) {
  return String(raw ?? '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/^\+/, '')
    .replace(/^\$/, '')
    .replace(/%$/, '')
}

/** Parse "3", "-2.5", ".2", or "45/51" into a number. Returns null otherwise. */
export function parseNumeric(raw) {
  const s = normalizeAnswer(raw)
  if (!s) return null

  const fraction = s.match(/^(-?(?:\d+\.?\d*|\.\d+))\/(-?(?:\d+\.?\d*|\.\d+))$/)
  if (fraction) {
    const denominator = Number(fraction[2])
    if (!denominator) return null
    return Number(fraction[1]) / denominator
  }

  if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(s)) return Number(s)
  return null
}

function decimalPlaces(s) {
  const dot = s.indexOf('.')
  return dot === -1 ? 0 : s.length - dot - 1
}

function significantDigits(s) {
  return s.replace(/[-.]/g, '').replace(/^0+/, '').length
}

export function checkFreeResponse(input, correct) {
  const given = normalizeAnswer(input)
  const expected = normalizeAnswer(correct)
  if (!given) return false
  if (given === expected) return true

  const givenValue = parseNumeric(given)
  const expectedValue = parseNumeric(expected)
  if (givenValue === null || expectedValue === null) return false

  const scale = Math.max(1, Math.abs(expectedValue))
  if (Math.abs(givenValue - expectedValue) <= TOLERANCE * scale) return true

  // Truncated or rounded decimal form of a non-terminating value.
  if (/^-?(?:\d+\.\d+|\.\d+)$/.test(given) && significantDigits(given) >= 3) {
    const factor = 10 ** decimalPlaces(given)
    const rounded = Math.round(expectedValue * factor) / factor
    const truncated = Math.trunc(expectedValue * factor) / factor
    if (
      Math.abs(givenValue - rounded) <= TOLERANCE ||
      Math.abs(givenValue - truncated) <= TOLERANCE
    ) {
      return true
    }
  }

  return false
}

/** Single entry point used by the app for either question type. */
export function isAnswerCorrect(question, response) {
  if (question.choices) return response === question.correct
  return checkFreeResponse(response, question.correct)
}
