import type { Part, Pools, Selection } from './builder'

// Lines that went out of the message because a part was switched off or a detail was emptied, and not because the person
// chose another one. Switching it on again, or typing the detail again, puts them back with their lock.
interface Waiting {
  key: string
  locked: boolean
  // What is in the message instead, or null for nothing. Once that is something else, the person has moved on.
  standIn: string | null
}

export type SetAside = Partial<Record<Part, Waiting>>

function isUsable(pools: Pools, part: Part, key: string): boolean {
  return pools[part].candidates.some((candidate) => candidate.key === key)
}

function waitingFor(setAside: SetAside, { picks, locks }: Selection, part: Part): Waiting | undefined {
  const waiting = setAside[part]
  return waiting && waiting.standIn === picks[part] && !locks[part] ? waiting : undefined
}

// Puts the lines back that can be used again
export function bringBack(selection: Selection, setAside: SetAside, pools: Pools): Selection {
  const picks = { ...selection.picks }
  const locks = { ...selection.locks }
  for (const part of Object.keys(picks) as Part[]) {
    const waiting = waitingFor(setAside, selection, part)
    if (!waiting || !isUsable(pools, part, waiting.key)) continue
    picks[part] = waiting.key
    locks[part] = waiting.locked
  }
  return { picks, locks }
}

// What is waiting after a change. `before` is what was in the message until then, and `after` is what is in it now.
export function putAside(setAside: SetAside, before: Selection, after: Selection, pools: Pools): SetAside {
  const next: SetAside = {}
  for (const part of Object.keys(before.picks) as Part[]) {
    const waiting = waitingFor(setAside, before, part)
    const key = waiting?.key ?? before.picks[part]
    if (key === null || isUsable(pools, part, key)) continue
    next[part] = { key, locked: waiting?.locked ?? before.locks[part], standIn: after.picks[part] }
  }
  return next
}
