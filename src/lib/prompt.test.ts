import { describe, expect, it } from 'vitest'
import { PURPOSES } from '../content'
import { ownLineProblem, placeholdersFor } from './builder'
import { SETUP_INSTRUCTIONS, setupPrompt } from './prompt'
import { parseSnapshot } from './snapshot'

function example() {
  const block = SETUP_INSTRUCTIONS.match(/```json\n([\s\S]*?)\n```/)
  if (!block) throw new Error('SETUP.md has no JSON example')
  return block[1]
}

describe('SETUP.md', () => {
  it('has an example that loads with nothing to report', () => {
    const loaded = parseSnapshot(example())
    if ('error' in loaded) throw new Error(loaded.error)
    expect(loaded.issues).toEqual([])
    expect(loaded.ownLines.length).toBeGreaterThan(0)
    for (const line of loaded.ownLines) {
      const purpose = PURPOSES.find((candidate) => candidate.id === line.purposeId)
      expect(purpose && ownLineProblem(line.text, purpose)).toBeNull()
    }
  })

  it('lists every purpose with its placeholders', () => {
    for (const purpose of PURPOSES) {
      const row = SETUP_INSTRUCTIONS.split('\n').find((line) => line.startsWith(`| \`${purpose.id}\` |`))
      expect(row, purpose.id).toBeDefined()
      for (const placeholder of placeholdersFor(purpose)) expect(row).toContain(placeholder)
    }
  })
})

describe('setupPrompt', () => {
  it('carries the instructions and then the current setup', () => {
    const prompt = setupPrompt('{ "app": "cold-dm-builder" }')
    expect(prompt).toContain(SETUP_INSTRUCTIONS.trim())
    expect(prompt.endsWith('## My current setup\n\n```json\n{ "app": "cold-dm-builder" }\n```')).toBe(true)
  })
})
