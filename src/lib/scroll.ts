import { flushSync } from 'react-dom'

const MARGIN = 24

// How far down the page to be when the questions close, in pixels from its top. The top is best, because the setup is
// there. But the message is what they asked for, so go as far as it takes to see all of it, and no further. On a
// screen too small for that, it starts at its heading, where the Copy button is.
export function scrollToShow(top: number, bottom: number, viewportHeight: number): number {
  return Math.max(0, Math.min(bottom + MARGIN - viewportHeight, top - MARGIN))
}

// Makes a change that can leave a longer or shorter message above a button, and scrolls by the difference, so that the
// button stays under the finger. On a wide screen the message is beside the buttons, so there is nothing to make up for.
export function keepInPlace(element: Element, change: () => void): void {
  const before = element.getBoundingClientRect().top
  // On the page right away, so the new position can be measured before anything is painted
  flushSync(change)
  const moved = element.getBoundingClientRect().top - before
  if (moved !== 0) window.scrollBy({ top: moved, behavior: 'instant' })
}
