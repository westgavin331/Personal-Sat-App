// Splits question text into paragraphs and bulleted lists.
//
// Research-notes questions ("While researching a topic, a student has taken the
// following notes:") store their notes as `•`-prefixed lines inside a single
// paragraph. Rendered as-is they come out as a run of text with bullet
// characters in it; Bluebook shows them as a real list, so this pulls those
// runs out into list blocks.

const BULLET = /^\s*[•·]\s*(.*)$/

/**
 * Returns an ordered list of blocks:
 *   { type: 'paragraph', text } | { type: 'list', items: [...] }
 */
export function parseBlocks(text) {
  const blocks = []

  for (const paragraph of String(text ?? '').split(/\n{2,}/)) {
    let lines = []
    let items = []

    const flushLines = () => {
      if (lines.length) {
        blocks.push({ type: 'paragraph', text: lines.join('\n') })
        lines = []
      }
    }
    const flushItems = () => {
      if (items.length) {
        blocks.push({ type: 'list', items })
        items = []
      }
    }

    for (const line of paragraph.split('\n')) {
      const bullet = line.match(BULLET)
      if (bullet) {
        flushLines()
        items.push(bullet[1])
      } else {
        flushItems()
        lines.push(line)
      }
    }

    flushItems()
    flushLines()
  }

  return blocks
}
