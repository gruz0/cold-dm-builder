const MARGIN = 24

// How far down the page to be when the questions close, in pixels from its top. The top is best, because the setup is
// there. But the message is what they asked for, so go as far as it takes to see all of it, and no further. On a
// screen too small for that, it starts at its heading, where the Copy button is.
export function scrollToShow(top: number, bottom: number, viewportHeight: number): number {
  return Math.max(0, Math.min(bottom + MARGIN - viewportHeight, top - MARGIN))
}
