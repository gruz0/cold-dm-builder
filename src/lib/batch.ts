import {
  CONNECTION_REQUEST_LIMIT,
  countCharacters,
  EMPTY_SELECTION,
  type Message,
  messageFor,
  messageLength,
  type Part,
  type Picks,
  type Pools,
  type Random,
  type ShuffleContext,
  textFor,
} from './builder'

// One message per person, for writing to several people at once. Everyone shares the purpose, the format and the
// details; the lines differ. Nothing here is ever saved, because it holds other people's names.

export const MAX_RECIPIENTS = 100

export interface BatchRow {
  id: string
  name: string
  picks: Picks
  // The message as it was last copied, or null. It can differ from the message now, after a shuffle or an edit.
  copiedText: string | null
}

// One name per line, or separated by commas. Semicolons and tabs work too, for a row pasted from a spreadsheet.
// The same name twice is two people.
export function parseNames(text: string): string[] {
  return text
    .split(/[\r\n,;\t]+/)
    .map((name) => name.replace(/\s+/g, ' ').trim())
    .filter((name) => name !== '')
}

export function rowMessage(row: BatchRow, context: ShuffleContext): Message {
  return messageFor({ ...context, name: row.name }, row.picks)
}

// What makes two messages the same to people who compare them. Another sign-off or P.S. is not enough.
const MIX: Part[] = ['opener', 'context', 'ask']
const CLOSING: Part[] = ['signoff', 'ps']

// By text and not by key, so an own line that reads like another once the details are in does not count as one more
function mixOf(picks: Picks, pools: Pools): string {
  return JSON.stringify(MIX.map((part) => textFor(part, pools, picks)))
}

export function countDifferent(rows: BatchRow[], pools: Pools): number {
  return new Set(rows.map((row) => mixOf(row.picks, pools))).size
}

interface Option {
  key: string | null
  text: string | null
  // Characters it adds to the message, compared with the first option of its part
  extra: number
  // How many people have this line already
  used: number
}

// Of the combinations that `score` allows (null means not allowed), one with the lowest score. Ties are random.
function pickLowest(
  lists: Option[][],
  score: (combination: Option[]) => number | null,
  random: Random,
): Option[] | null {
  let best: Option[] | null = null
  let lowest = Number.POSITIVE_INFINITY
  let ties = 0
  const chosen: Option[] = []

  const walk = (index: number) => {
    if (index < lists.length) {
      for (const option of lists[index]) {
        chosen[index] = option
        walk(index + 1)
      }
      return
    }
    const value = score(chosen)
    if (value === null || value > lowest) return
    ties = value < lowest ? 1 : ties + 1
    lowest = value
    if (ties === 1 || random() * ties < 1) best = [...chosen]
  }
  walk(0)
  return best
}

function sum(options: Option[], value: 'extra' | 'used'): number {
  return options.reduce((total, option) => total + option[value], 0)
}

// Lines for one person: a mix nobody in `taken` has, made of the lines used least so far. A mix is only repeated
// when there is no other. Locked parts are the same for everyone. `current` is what the person has now (it is in
// `taken` too), for a shuffle that has to change something. Returns null when nothing (else) fits the format.
function pickLines(
  name: string,
  taken: Picks[],
  context: ShuffleContext,
  random: Random,
  current?: Picks,
): Picks | null {
  const { pools, selection } = context
  const named = { ...context, name }
  const limit = context.format === 'request' ? CONNECTION_REQUEST_LIMIT : Number.POSITIVE_INFINITY

  const allowed = (part: Part) =>
    pools[part].candidates.filter((line) => !selection.locks[part] || line.key === selection.picks[part])
  const first = { ...EMPTY_SELECTION.picks }
  for (const part of [...MIX, ...CLOSING]) first[part] = allowed(part)[0]?.key ?? null
  const base = messageLength(named, first)

  const optionsFor = (part: Part): Option[] => {
    const lines = allowed(part)
    // A part that is off or has nothing to pick is missing for everyone, so everyone has "it"
    if (lines.length === 0) return [{ key: null, text: null, extra: 0, used: taken.length }]
    const texts = taken.map((picks) => textFor(part, pools, picks))
    return lines.map(({ key, text }) => ({
      key,
      text,
      extra: messageLength(named, { ...first, [part]: key }) - base,
      used: texts.filter((other) => other === text).length,
    }))
  }
  const mixLists = MIX.map(optionsFor)
  const closingLists = CLOSING.map(optionsFor)
  const shortestClosing = closingLists.reduce(
    (total, list) => total + Math.min(...list.map((option) => option.extra)),
    0,
  )

  const takenMixes = new Map<string, number>()
  for (const picks of taken) {
    const mix = mixOf(picks, pools)
    takenMixes.set(mix, (takenMixes.get(mix) ?? 0) + 1)
  }
  const currentMix = current && mixOf(current, pools)
  // Larger than any sum of line counts, so a mix nobody has always wins
  const perRepeat = MIX.length * taken.length + 1

  const mix = pickLowest(
    mixLists,
    (options) => {
      if (base + sum(options, 'extra') + shortestClosing > limit) return null
      const used = sum(options, 'used')
      // A mix can only be taken, or be the current one, when someone has each of its lines
      if (options.some((option) => option.used === 0)) return used
      const id = JSON.stringify(options.map((option) => option.text))
      if (id === currentMix) return null
      return (takenMixes.get(id) ?? 0) * perRepeat + used
    },
    random,
  )

  const closingFor = (length: number, accept: (options: Option[]) => boolean) =>
    pickLowest(
      closingLists,
      (options) => (length + sum(options, 'extra') > limit || !accept(options) ? null : sum(options, 'used')),
      random,
    )
  const toPicks = (mixKeys: (string | null)[], closing: Option[]): Picks => ({
    opener: mixKeys[0],
    context: mixKeys[1],
    ask: mixKeys[2],
    signoff: closing[0].key,
    ps: closing[1].key,
  })

  if (mix) {
    const closing = closingFor(base + sum(mix, 'extra'), () => true)
    return (
      closing &&
      toPicks(
        mix.map((option) => option.key),
        closing,
      )
    )
  }
  if (!current) return null

  // Every other mix is ruled out, so a shuffle can still change the sign-off or the P.S.
  const withoutClosing = messageLength(named, { ...current, signoff: first.signoff, ps: first.ps })
  const closing = closingFor(
    withoutClosing,
    ([signoff, ps]) => signoff.key !== current.signoff || ps.key !== current.ps,
  )
  return (
    closing &&
    toPicks(
      MIX.map((part) => current[part]),
      closing,
    )
  )
}

// The shortest message there is, for a person whose name leaves no room for any other
function shortestLines(name: string, context: ShuffleContext): Picks {
  const { pools, selection } = context
  const named = { ...context, name }
  const picks = { ...EMPTY_SELECTION.picks }
  for (const part of [...MIX, ...CLOSING]) {
    if (selection.locks[part]) {
      picks[part] = selection.picks[part]
      continue
    }
    let shortest = Number.POSITIVE_INFINITY
    for (const { key } of pools[part].candidates) {
      const length = messageLength(named, { ...EMPTY_SELECTION.picks, [part]: key })
      if (length < shortest) {
        shortest = length
        picks[part] = key
      }
    }
  }
  return picks
}

function stillWorks(row: BatchRow, context: ShuffleContext): boolean {
  const { pools, format } = context
  const available = [...MIX, ...CLOSING].every((part) => {
    const { candidates } = pools[part]
    return candidates.length === 0
      ? row.picks[part] === null
      : candidates.some((candidate) => candidate.key === row.picks[part])
  })
  return (
    available && (format !== 'request' || countCharacters(rowMessage(row, context).text) <= CONNECTION_REQUEST_LIMIT)
  )
}

// Keeps every message that is still allowed and picks new lines for the others, after the details, the lines or
// the format changed. A new row has no lines yet, so it always gets some.
export function refreshBatch(rows: BatchRow[], context: ShuffleContext, random: Random = Math.random): BatchRow[] {
  const picked = new Map<string, Picks>()
  for (const row of rows) if (stillWorks(row, context)) picked.set(row.id, row.picks)

  // The longest name first: whatever fits with it fits the shorter ones too, so nobody takes its last free mix
  const waiting = rows
    .filter((row) => !picked.has(row.id))
    .sort((a, b) => countCharacters(b.name) - countCharacters(a.name))
  for (const row of waiting) {
    const picks = pickLines(row.name, [...picked.values()], context, random) ?? shortestLines(row.name, context)
    picked.set(row.id, picks)
  }
  return rows.map((row) => ({ ...row, picks: picked.get(row.id) ?? row.picks }))
}

// A message for each name, in the same order. Someone whose message was already copied keeps it, so adding a name
// to the list does not lose track of who is done.
export function makeBatch(
  names: string[],
  previous: BatchRow[],
  context: ShuffleContext,
  newId: () => string,
  random: Random = Math.random,
): BatchRow[] {
  const copied = previous.filter((row) => row.copiedText !== null)
  const rows = names.map((name): BatchRow => {
    const index = copied.findIndex((row) => row.name === name)
    if (index >= 0) return copied.splice(index, 1)[0]
    return { id: newId(), name, picks: EMPTY_SELECTION.picks, copiedText: null }
  })
  return refreshBatch(rows, context, random)
}

// Other lines for one person, or null when there are none to change to
export function shuffleRow(
  rows: BatchRow[],
  id: string,
  context: ShuffleContext,
  random: Random = Math.random,
): BatchRow[] | null {
  const row = rows.find((candidate) => candidate.id === id)
  if (!row) return null
  const picks = pickLines(
    row.name,
    rows.map((candidate) => candidate.picks),
    context,
    random,
    row.picks,
  )
  return picks && rows.map((candidate) => (candidate.id === id ? { ...candidate, picks } : candidate))
}
