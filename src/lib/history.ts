import { CONNECTION_REQUEST_LIMIT, countCharacters, messageFor, type Picks, type ShuffleContext } from './builder'

const MAX_STEPS = 20

// The lines of earlier messages, oldest first. Kept for this visit only: which lines they were, not the names or text.
export type History = Picks[]

export function remember(history: History, picks: Picks): History {
  const last = history.at(-1)
  // Switching the format back and forth would otherwise push real steps out
  if (last && (Object.keys(picks) as (keyof Picks)[]).every((part) => last[part] === picks[part])) return history
  return [...history, picks].slice(-MAX_STEPS)
}

export interface Step {
  picks: Picks
  // What is left to go back to after this step
  history: History
}

// The latest earlier message that can still be used, or null when there is none. Locked parts stay as they are, and
// so does a part whose old line is not allowed any more. Steps that would change nothing on screen, or go over the
// limit of a connection request, are skipped.
export function stepBack(history: History, context: ShuffleContext): Step | null {
  const { selection, pools, format } = context
  const current = messageFor(context, selection.picks).text

  for (let index = history.length - 1; index >= 0; index -= 1) {
    const picks = { ...selection.picks }
    for (const part of Object.keys(picks) as (keyof Picks)[]) {
      const key = history[index][part]
      if (!selection.locks[part] && pools[part].candidates.some((candidate) => candidate.key === key)) picks[part] = key
    }
    const { text } = messageFor(context, picks)
    if (text === current) continue
    if (format === 'request' && countCharacters(text) > CONNECTION_REQUEST_LIMIT) continue
    return { picks, history: history.slice(0, index) }
  }
  return null
}
