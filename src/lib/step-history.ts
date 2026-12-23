import type { Step } from './steps'

// Makes the browser's Back button go through the first-visit questions. Each question after the first one gets an entry
// in the tab's history, with the same address, because analytics reports a new one. An entry says which question it is
// for, and never what was answered.
interface Entry {
  step: Step
  // How many entries it is from the first question
  depth: number
  // The question in the entry before it
  from: Step | null
}

const KEY = 'coldDmQuestion'

function readEntry(state: unknown): Entry | null {
  const entry = (state as Record<string, unknown> | null)?.[KEY] as Entry | undefined
  return entry && Number.isInteger(entry.depth) ? entry : null
}

export interface StepHistory {
  show: (step: Step | null) => void
  back: (previous: Step) => boolean
  arrive: (state: unknown, canAsk: (step: Step) => boolean) => Step | null
}

export function createStepHistory(
  history: Pick<History, 'state' | 'pushState' | 'replaceState' | 'go' | 'scrollRestoration'>,
): StepHistory {
  let shown: Step | null = null
  // The browser moves a moment after it is asked to
  let moving: 'back' | 'to-start' | null = null

  const replace = (entry: Entry) => history.replaceState({ ...history.state, [KEY]: entry }, '')

  function goToStart({ depth }: Entry) {
    moving = 'to-start'
    history.go(-depth)
  }

  return {
    // Keeps the history in step with the question on screen, or null for the builder. Safe to call at any time.
    show(step) {
      const before = shown
      shown = step
      if (moving) return
      const entry = readEntry(history.state)
      // The questions are over, or start again after a reload, so one press of Back should leave
      if (entry && entry.depth > 0 && (!step || !before)) goToStart(entry)
      else if (!step || (entry?.step === step && before)) return
      // The first question, or a link opened in this tab, which has an entry of its own
      else if (!entry || !before) replace({ step, depth: 0, from: null })
      else {
        // Otherwise the browser scrolls to where that question was left, and away from the message at the end
        history.scrollRestoration = 'manual'
        history.pushState({ [KEY]: { step, depth: entry.depth + 1, from: entry.step } }, '')
      }
    },

    // For the Back button on the page. False when the entry before this one is for another question, as it is after
    // "Use this one", which skips some. Then this entry becomes the one for `previous`, and the caller shows it.
    back(previous) {
      if (moving) return true
      const entry = readEntry(history.state)
      if (entry && entry.depth > 0 && entry.from === previous) {
        moving = 'back'
        history.go(-1)
        return true
      }
      replace({ depth: 0, from: null, ...entry, step: previous })
      return false
    },

    // After the browser has moved to another entry. Gives the question to show, or null to leave things as they are.
    arrive(state, canAsk) {
      const entry = readEntry(state)
      const wasMoving = moving
      moving = null
      if (wasMoving === 'to-start') {
        history.scrollRestoration = 'auto'
        if (shown) replace({ step: shown, depth: 0, from: null })
        return null
      }
      // A link opened in this tab. What it says is read elsewhere.
      if (!entry) return null
      if (!shown) {
        // Forward, back to a question that has been answered
        if (entry.depth > 0) goToStart(entry)
        return null
      }
      if (canAsk(entry.step)) return entry.step
      // It has no such question any more, because a link has chosen another purpose or answered it
      replace({ ...entry, step: shown })
      return null
    },
  }
}
