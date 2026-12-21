import { describe, expect, it } from 'vitest'
import { restoreLine } from './lines'

const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ id, text: id }))

describe('restoreLine', () => {
  it('puts a line back before the one that followed it', () => {
    expect(restoreLine([a, c], b, 'c')).toEqual([a, b, c])
    expect(restoreLine([b, c], a, 'b')).toEqual([a, b, c])
  })

  it('puts it at the end when it was last, or when the next line is gone', () => {
    expect(restoreLine([a, b], c, null)).toEqual([a, b, c])
    expect(restoreLine([a], b, 'c')).toEqual([a, b])
  })

  it('never adds a line twice', () => {
    expect(restoreLine([a, b], a, 'b')).toEqual([a, b])
  })
})
