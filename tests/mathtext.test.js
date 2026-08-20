// Exponent notation parsing. The shapes here are taken from what actually
// appears in questions.json, plus the edge cases that must NOT be treated as
// exponents.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { hasExponent, parseExponents } from '../src/lib/mathText.js'

/** Flatten tokens back to a readable form: exponents wrapped in [ ]. */
const show = (text) =>
  parseExponents(text)
    .map((t) => (t.type === 'sup' ? `[${t.value}]` : t.value))
    .join('')

test('a single-digit exponent is raised', () => {
  assert.equal(show('12x^3'), '12x[3]')
  assert.equal(show('cm^2'), 'cm[2]')
})

test('a multi-digit exponent is raised whole', () => {
  assert.equal(show('x^45'), 'x[45]')
  assert.equal(show('2^10'), '2[10]')
})

test('a single-letter exponent is raised', () => {
  assert.equal(show('a^x'), 'a[x]')
  assert.equal(show('a*x^b, where a'), 'a*x[b], where a')
})

test('a parenthesised exponent is raised without its parentheses', () => {
  assert.equal(show('x^(1/5)'), 'x[1/5]')
  assert.equal(show('260(1.04)^((6/4)t)'), '260(1.04)[(6/4)t]', 'nested parentheses')
  assert.equal(show('36*x^(9+1/8)'), '36*x[9+1/8]')
  assert.equal(show('5,470(0.64)^(x/12)'), '5,470(0.64)[x/12]')
})

test('an exponent stops before the arithmetic that follows it', () => {
  // The bug this guards: raising "2-24x" instead of just the 2.
  assert.equal(show('2x^2-24x+64'), '2x[2]-24x+64')
  assert.equal(show('x^2-bx+676=0'), 'x[2]-bx+676=0')
  assert.equal(show('x^2 + (y - 1)'), 'x[2] + (y - 1)')
  assert.equal(show('b^2-4(676)<0'), 'b[2]-4(676)<0')
})

test('several exponents in one string are all raised', () => {
  assert.equal(show('6*(3^5 * x^45)^(1/5) = 3*x^9'), '6*(3[5] * x[45])[1/5] = 3*x[9]')
  assert.equal(show('- 5x^3 = 7x^3'), '- 5x[3] = 7x[3]')
})

test('a negative exponent keeps its sign', () => {
  assert.equal(show('2^-3'), '2[-3]')
})

test('text without exponents is returned untouched', () => {
  const plain = 'Which choice best states the main idea of the text?'
  assert.equal(show(plain), plain)
  assert.equal(hasExponent(plain), false)
  assert.deepEqual(parseExponents(plain), [{ type: 'text', value: plain }])
})

test('a caret that is not an exponent is left as literal text', () => {
  for (const odd of ['3 ^ 4', 'ends with ^', '^^', 'x^()', 'x^ 2']) {
    assert.equal(show(odd), odd, `should not have parsed: ${odd}`)
    assert.equal(hasExponent(odd), false)
  }
})

test('parsing is lossless apart from carets and exponent parentheses', () => {
  const input = 'Solve 4x^2 + bx - 4 and 6*(3^5)^(1/5) plus a^x.'
  const rebuilt = parseExponents(input)
    .map((t) => t.value)
    .join('')
  assert.equal(rebuilt, 'Solve 4x2 + bx - 4 and 6*(35)1/5 plus ax.')
})

test('empty and missing text do not throw', () => {
  assert.deepEqual(parseExponents(''), [])
  assert.deepEqual(parseExponents(null), [])
  assert.deepEqual(parseExponents(undefined), [])
})

// --------------------------------------------------------------------------
// against the real bank
// --------------------------------------------------------------------------

const BANK = JSON.parse(
  readFileSync(new URL('../src/data/questions.json', import.meta.url), 'utf8'),
)

const allText = (question) => [
  question.stem,
  question.passage ?? '',
  question.explanation,
  ...(question.choices ?? []).map((c) => c.text),
  ...Object.values(question.wrong_explanations ?? {}),
]

test('every caret in the bank parses into an exponent', () => {
  const unparsed = []
  for (const question of BANK) {
    for (const text of allText(question)) {
      for (const token of parseExponents(text)) {
        if (token.type === 'text' && token.value.includes('^')) {
          unparsed.push(`${question.id}: ${token.value.trim().slice(0, 60)}`)
        }
      }
    }
  }
  assert.deepEqual(unparsed, [], 'these carets would still render raw')
})

test('the bank really does contain exponents to render', () => {
  const withExponents = BANK.filter((q) => allText(q).some(hasExponent))
  assert.ok(withExponents.length > 0, 'nothing to test against')
  assert.equal(withExponents.length, 22, 'update when the bank changes')
})

test('no exponent swallows text that belongs on the baseline', () => {
  // A raised run should never contain a space or run past ~8 characters — both
  // would mean the parser grabbed prose after the caret.
  for (const question of BANK) {
    for (const text of allText(question)) {
      for (const token of parseExponents(text)) {
        if (token.type !== 'sup') continue
        assert.ok(!/\s/.test(token.value), `${question.id}: raised "${token.value}"`)
        assert.ok(token.value.length <= 8, `${question.id}: raised "${token.value}"`)
      }
    }
  }
})
