import { useEffect, useState } from 'react'
import { createStepHistory } from '../lib/step-history'
import type { Step } from '../lib/steps'

// `step` is the first-visit question on screen, or null when there is none. Returns what the Back button on the page
// calls, which is false when the caller has to show the question itself.
export function useStepHistory(step: Step | null, canAsk: (step: Step) => boolean, onAsk: (step: Step) => void) {
  const [steps] = useState(() => createStepHistory(window.history))

  // Before the effect below, which can make the browser move
  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const next = steps.arrive(event.state, canAsk)
      if (next) onAsk(next)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  })
  // After every render, because a link opened in this tab can leave the question as it was
  useEffect(() => steps.show(step))

  return steps.back
}
