// Sizing rules for the docked calculator pane.

import test from 'node:test'
import assert from 'node:assert/strict'

import {
  CALC_DEFAULT_WIDTH,
  CALC_MIN_WIDTH,
  MIN_QUESTION_WIDTH,
  clampCalculatorWidth,
} from '../src/lib/layout.js'

const WIDE = 1600

test('a width within range is kept as-is', () => {
  assert.equal(clampCalculatorWidth(600, WIDE), 600)
  assert.equal(clampCalculatorWidth(CALC_DEFAULT_WIDTH, WIDE), CALC_DEFAULT_WIDTH)
})

test('the calculator cannot be dragged below its minimum', () => {
  assert.equal(clampCalculatorWidth(0, WIDE), CALC_MIN_WIDTH)
  assert.equal(clampCalculatorWidth(-500, WIDE), CALC_MIN_WIDTH)
  assert.equal(clampCalculatorWidth(CALC_MIN_WIDTH - 1, WIDE), CALC_MIN_WIDTH)
})

test('the calculator cannot squeeze the question column below its minimum', () => {
  const max = clampCalculatorWidth(Number.MAX_SAFE_INTEGER, WIDE)
  assert.equal(max, WIDE - MIN_QUESTION_WIDTH)
  assert.ok(WIDE - max >= MIN_QUESTION_WIDTH, 'question column keeps its room')
})

test('on a window too narrow for both minimums, the calculator stays usable', () => {
  // 600px cannot fit a 320 calculator and a 420 question at once.
  const narrow = 600
  assert.equal(clampCalculatorWidth(500, narrow), CALC_MIN_WIDTH)
  assert.ok(
    clampCalculatorWidth(500, narrow) >= CALC_MIN_WIDTH,
    'never returns something unusable',
  )
})

test('the default width leaves a comfortable question column on a normal window', () => {
  const width = clampCalculatorWidth(CALC_DEFAULT_WIDTH, 1440)
  assert.equal(width, CALC_DEFAULT_WIDTH)
  assert.ok(1440 - width >= MIN_QUESTION_WIDTH)
})

test('a non-numeric width falls back to the default rather than NaN', () => {
  assert.equal(clampCalculatorWidth(undefined, WIDE), CALC_DEFAULT_WIDTH)
  assert.equal(clampCalculatorWidth(NaN, WIDE), CALC_DEFAULT_WIDTH)
})

test('widths are whole pixels', () => {
  assert.equal(clampCalculatorWidth(500.6, WIDE), 501)
  assert.equal(Number.isInteger(clampCalculatorWidth(432.4, WIDE)), true)
})
