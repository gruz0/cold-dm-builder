import { describe, expect, it } from 'vitest'
import { PURPOSES } from '../content'
import { type Example, FIRST_EXAMPLE, shuffleExample } from './example'

// The same numbers on every run
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

function shuffled(times: number): Example[] {
  const random = seeded(1)
  const examples: Example[] = []
  let current = FIRST_EXAMPLE
  for (let i = 0; i < times; i += 1) {
    current = shuffleExample(current, random)
    examples.push(current)
  }
  return examples
}

describe('the example on the home page', () => {
  it('starts with a whole message', () => {
    expect(FIRST_EXAMPLE.text).toBe(
      "Hi Sarah,\n\nthis is a cold message, but at least it's a short one.\n\nI'm looking for a founding engineer role at an early-stage startup.\n\nDo you know anyone who's hiring for that right now?\n\nBest,\nAlex",
    )
  })

  it('goes to another purpose with every shuffle, and gets to all of them', () => {
    const ids = [FIRST_EXAMPLE, ...shuffled(200)].map(({ purpose }) => purpose.id)
    for (let i = 1; i < ids.length; i += 1) expect(ids[i]).not.toBe(ids[i - 1])
    expect(new Set(ids).size).toBe(PURPOSES.length)
  })

  it('is always a whole message, with a relationship the purpose has', () => {
    for (const { purpose, relationship, text } of shuffled(500)) {
      if (purpose.relationship) expect(relationship).toBe(purpose.relationship)
      expect(text).not.toMatch(/[{}]/)
      // Greeting, opener, context, ask, sign-off with the name
      expect(text.split('\n\n'), text).toHaveLength(5)
      expect(text).toMatch(/^Hi Sarah,\n\n[\s\S]+,\nAlex$/)
    }
  })
})
