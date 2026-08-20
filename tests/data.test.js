// Integrity of the question bank itself. These guard the shape the UI relies
// on, so a bad edit to questions.json fails here rather than rendering wrong.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const BANK = JSON.parse(
  readFileSync(new URL('../src/data/questions.json', import.meta.url), 'utf8'),
)

const multipleChoice = BANK.filter((q) => q.choices)
const freeResponse = BANK.filter((q) => !q.choices)

// Exact totals, so a truncated or half-written questions.json fails loudly.
// Bump these when questions are added to the bank.
test('the bank has the expected shape', () => {
  assert.equal(BANK.length, 240)
  assert.equal(multipleChoice.length, 212)
  assert.equal(freeResponse.length, 28)
  assert.equal(multipleChoice.length + freeResponse.length, BANK.length)
})

test('both practice tests are present and did not overwrite each other', () => {
  const practiceTest5 = BANK.filter((q) => q.id.startsWith('pt5-'))
  const original = BANK.filter((q) => !q.id.startsWith('pt5-'))
  assert.equal(original.length, 120, 'the original bank should be intact')
  assert.equal(practiceTest5.length, 120, 'practice test 5 should be appended in full')
})

test('every multiple-choice question explains exactly its wrong choices', () => {
  for (const question of multipleChoice) {
    const reasons = question.wrong_explanations
    assert.ok(reasons, `${question.id} has no wrong_explanations`)

    const expected = question.choices
      .map((choice) => choice.id)
      .filter((id) => id !== question.correct)

    assert.deepEqual(
      Object.keys(reasons).sort(),
      [...expected].sort(),
      `${question.id} explains the wrong set of choices`,
    )

    assert.ok(
      !(question.correct in reasons),
      `${question.id} explains away its own correct answer`,
    )
  }
})

test('no wrong-choice explanation is blank', () => {
  for (const question of multipleChoice) {
    for (const [id, text] of Object.entries(question.wrong_explanations)) {
      assert.equal(typeof text, 'string', `${question.id}/${id} is not a string`)
      assert.ok(text.trim().length > 0, `${question.id}/${id} is blank`)
    }
  }
})

test('free-response questions carry no wrong-choice explanations', () => {
  for (const question of freeResponse) {
    assert.equal(
      question.wrong_explanations,
      null,
      `${question.id} should have null wrong_explanations`,
    )
  }
})

test('every question still has the fields the UI reads', () => {
  for (const question of BANK) {
    for (const field of ['id', 'section', 'domain', 'stem', 'correct', 'explanation']) {
      assert.ok(question[field], `${question.id} is missing ${field}`)
    }
    assert.ok([1, 2, 3].includes(question.difficulty), `${question.id} has a bad difficulty`)
    assert.ok(
      ['reading_writing', 'math'].includes(question.section),
      `${question.id} has a bad section`,
    )
  }
})

test('question ids are unique', () => {
  assert.equal(new Set(BANK.map((q) => q.id)).size, BANK.length)
})
