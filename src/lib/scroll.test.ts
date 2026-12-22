import { afterEach, describe, expect, it, vi } from 'vitest'
import { keepInPlace, scrollToShow } from './scroll'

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

describe('keeping a button in place', () => {
  afterEach(() => vi.unstubAllGlobals())

  // A button that is `by` pixels further down after the change
  function scrolledAfterMoving(by: number) {
    const scrollBy = vi.fn()
    vi.stubGlobal('window', { scrollBy })
    let top = 500
    const button = { getBoundingClientRect: () => ({ top }) } as Element
    keepInPlace(button, () => {
      top += by
    })
    return scrollBy.mock.calls
  }

  it('scrolls down as far as a longer message pushed it', () => {
    expect(scrolledAfterMoving(52)).toEqual([[{ top: 52, behavior: 'instant' }]])
  })

  it('scrolls up when the message got shorter', () => {
    expect(scrolledAfterMoving(-26)).toEqual([[{ top: -26, behavior: 'instant' }]])
  })

  it('leaves the page alone when the button did not move', () => {
    expect(scrolledAfterMoving(0)).toEqual([])
  })
})
