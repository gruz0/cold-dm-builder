import { describe, expect, it } from 'vitest'
import { scrollToShow } from './scroll'

describe('where the page is when the questions close', () => {
  it('stays at the top when the whole message is on screen there', () => {
    expect(scrollToShow(640, 1070, 1200)).toBe(0)
  })

  it('goes only as far as it takes to show the end of the message', () => {
    expect(scrollToShow(640, 1160, 800)).toBe(384)
  })

  it('starts at the heading when the message is taller than the screen', () => {
    expect(scrollToShow(1015, 1692, 640)).toBe(991)
  })
})
