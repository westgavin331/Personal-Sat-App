// Paragraph / bulleted-list splitting for question text.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { parseBlocks } from '../src/lib/textBlocks.js'

test('plain text is a single paragraph', () => {
  assert.deepEqual(parseBlocks('Just a sentence.'), [
    { type: 'paragraph', text: 'Just a sentence.' },
  ])
})

test('bullet lines become a list block', () => {
  const blocks = parseBlocks('Notes:\n• First point.\n• Second point.')
  assert.deepEqual(blocks, [
    { type: 'paragraph', text: 'Notes:' },
    { type: 'list', items: ['First point.', 'Second point.'] },
  ])
})

test('text after a list starts a new paragraph', () => {
  const blocks = parseBlocks('Intro\n• a\n• b\nThe student wants to…')
  assert.deepEqual(blocks.map((b) => b.type), ['paragraph', 'list', 'paragraph'])
  assert.deepEqual(blocks[2], { type: 'paragraph', text: 'The student wants to…' })
})

test('blank-line paragraphs still split', () => {
  const blocks = parseBlocks('One\n\nTwo')
  assert.deepEqual(blocks, [
    { type: 'paragraph', text: 'One' },
    { type: 'paragraph', text: 'Two' },
  ])
})

test('a lone hyphen is not mistaken for a bullet', () => {
  // Minus signs open plenty of maths lines; only real bullet glyphs count.
  const blocks = parseBlocks('-4x + 2 = 10')
  assert.deepEqual(blocks, [{ type: 'paragraph', text: '-4x + 2 = 10' }])
})

test('empty input produces no blocks worth rendering', () => {
  assert.deepEqual(parseBlocks(''), [{ type: 'paragraph', text: '' }])
  assert.deepEqual(parseBlocks(null), [{ type: 'paragraph', text: '' }])
})

const BANK = JSON.parse(
  readFileSync(new URL('../src/data/questions.json', import.meta.url), 'utf8'),
)

test('the research-notes questions all produce a list block', () => {
  const notes = BANK.filter((q) => /following notes/i.test(q.passage ?? ''))
  assert.ok(notes.length > 0, 'expected notes questions in the bank')

  for (const question of notes) {
    const blocks = parseBlocks(question.passage)
    const lists = blocks.filter((b) => b.type === 'list')
    assert.equal(lists.length, 1, `${question.id} should have exactly one notes list`)
    assert.ok(lists[0].items.length >= 3, `${question.id} has too few notes`)
    for (const item of lists[0].items) {
      assert.ok(!item.startsWith('•'), 'the bullet glyph should be stripped from the text')
      assert.ok(item.trim().length > 0, 'no empty note items')
    }
  }
})
