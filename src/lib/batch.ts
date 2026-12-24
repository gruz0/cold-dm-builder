import {
  countCharacters,
  EMPTY_SELECTION,
  ENOUGH_FRESH,
  type Message,
  MIX_PARTS,
  type Mix,
  messageFor,
  messageLength,
  type Part,
  type Picks,
  type Pools,
  type Random,
  type ShuffleContext,
  textFor,
  withoutChosenLines,
  withoutChosenPools,
} from './builder'

// One message per person, for writing to several people at once. Everyone shares the purpose, the format and the
// details; the lines differ. Nothing here is ever saved, because it holds other people's names.

export const MAX_RECIPIENTS = 100

export interface BatchRow {
  id: string
  // As it was typed, so two people greeted the same way can be told apart
  name: string
  // What comes after "Hi": the whole name, until they choose less of it
  greeting: string
  picks: Picks
  // The lines that a longer greeting left no room for, to put back when they fit again
  replaced?: Picks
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

// Any more, and it is hardly a name
const MAX_FIRST_NAME_WORDS = 3

// How someone can be greeted: from the first word up, then the last word, for a name with the family name first, and the
// whole name at the end. Nothing can tell where a first name ends: "Abdul Rahman" is one and "John Smith" is not. So the
// app never shortens a name on its own.
export function greetingChoices(name: string): string[] {
  const words = name.split(' ')
  const shorter = words.slice(0, -1).slice(0, MAX_FIRST_NAME_WORDS)
  // A set, because the first word and the last one can be the same
  return [...new Set([...shorter.map((_, index) => words.slice(0, index + 1).join(' ')), ...words.slice(-1), name])]
}

export interface RepeatedName {
  // As it was first typed
  name: string
  // Where on the list, counted from 1, as the messages are
  numbers: number[]
}

// Names that are on the list more than once. They can be two people, so they all stay.
export function repeatedNames(rows: BatchRow[]): RepeatedName[] {
  const seen = new Map<string, RepeatedName>()
  for (const [index, { name }] of rows.entries()) {
    const key = name.normalize('NFC').toLowerCase()
    const entry = seen.get(key)
    if (entry) entry.numbers.push(index + 1)
    else seen.set(key, { name, numbers: [index + 1] })
  }
  return [...seen.values()].filter(({ numbers }) => numbers.length > 1)
}

export function rowMessage(row: BatchRow, context: ShuffleContext): Message {
  return messageFor({ ...context, name: row.greeting }, row.picks)
}

const CLOSING: Part[] = ['signoff', 'ps']

// By text and not by key, so an own line that reads like another once the details are in does not count as one more
function mixOf(mix: Mix, pools: Pools): string {
  return JSON.stringify(MIX_PARTS.map((part) => textFor(part, pools, { ...EMPTY_SELECTION.picks, ...mix })))
}

// Every line was in one message that was copied lately. Not for a person whose message was copied, because that one
// can be their own.
export function repeatsRecent(row: BatchRow, { pools, recent = [] }: ShuffleContext): boolean {
  if (row.copiedText !== null) return false
  const mix = mixOf(row.picks, pools)
  return recent.some((other) => mixOf(other, pools) === mix)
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
  // The recent messages that have this line, one bit for each
  recent: number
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

// The same steps as in the builder: 0 for one line at most in common with any recent message, 1 for more, 2 for all.
// Bits, because it runs for every mix and every person.
function likeness(options: Option[]): 0 | 1 | 2 {
  let once = 0
  let twice = 0
  let all = -1
  for (const { text, recent } of options) {
    if (text === null) continue
    twice |= once & recent
    once |= recent
    all &= recent
  }
  if (twice === 0) return 0
  return all === 0 ? 1 : 2
}

// Lines for one person: a mix nobody in `taken` has, as unlike the messages copied lately as it can be, made of the
// lines used least so far. A mix is only repeated when there is no other. Locked parts are the same for everyone.
// `current` is what the person has now (it is in `taken` too), for a shuffle that has to change something. Returns null
// when nothing (else) fits the format.
function pickLines(
  name: string,
  taken: Picks[],
  context: ShuffleContext,
  random: Random,
  current?: Picks,
): Picks | null {
  const { pools, selection, recent = [] } = context
  const named = { ...context, name }
  const limit = context.limit ?? Number.POSITIVE_INFINITY

  const allowed = (part: Part) =>
    pools[part].candidates.filter((line) => !selection.locks[part] || line.key === selection.picks[part])
  const first = { ...EMPTY_SELECTION.picks }
  for (const part of [...MIX_PARTS, ...CLOSING]) first[part] = allowed(part)[0]?.key ?? null
  const base = messageLength(named, first)

  const optionsFor = (part: Part): Option[] => {
    const lines = allowed(part)
    // A part that is off or has nothing to pick is missing for everyone, so everyone has "it"
    if (lines.length === 0) return [{ key: null, text: null, extra: 0, used: taken.length, recent: 0 }]
    const texts = taken.map((picks) => textFor(part, pools, picks))
    const recentTexts = recent.map((mix) => textFor(part, pools, { ...EMPTY_SELECTION.picks, ...mix }))
    return lines.map(({ key, text }) => ({
      key,
      text,
      extra: messageLength(named, { ...first, [part]: key }) - base,
      used: texts.filter((other) => other === text).length,
      recent: recentTexts.reduce((bits, other, index) => (other === text ? bits | (1 << index) : bits), 0),
    }))
  }
  const mixLists = MIX_PARTS.map(optionsFor)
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
  const currentTexts = current && MIX_PARTS.map((part) => textFor(part, pools, current))
  // A shuffle is about this person, so other lines than they have now come before using every line as often. That would
  // leave only a few mixes to go round.
  const preference = (options: Option[]) =>
    currentTexts ? options.filter((option, index) => option.text === currentTexts[index]).length : sum(options, 'used')
  // Larger than any preference, so being unlike the recent messages comes before using every line as often
  const perStep = MIX_PARTS.length * taken.length + 1
  // Larger than any likeness, so a mix nobody in the list has always wins
  const perRepeat = 3 * perStep

  // Mixes that nobody has and that are not like a recent message
  let fresh = 0
  const pickMix = (closeIsFine: boolean) =>
    pickLowest(
      mixLists,
      (options) => {
        if (base + sum(options, 'extra') + shortestClosing > limit) return null
        const like = likeness(options)
        const score = (closeIsFine && like === 1 ? 0 : like) * perStep + preference(options)
        // A mix can only be taken, or be the current one, when someone has each of its lines
        if (options.every((option) => option.used > 0)) {
          const id = JSON.stringify(options.map((option) => option.text))
          if (id === currentMix) return null
          const times = takenMixes.get(id)
          if (times) return times * perRepeat + score
        }
        if (like === 0) fresh += 1
        return score
      },
      random,
    )
  let mix = pickMix(false)
  // Shuffling the same person again and again would go round the few fresh ones, so close ones get a chance too
  if (current && fresh < ENOUGH_FRESH && random() * ENOUGH_FRESH >= fresh) mix = pickMix(true)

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
      MIX_PARTS.map((part) => current[part]),
      closing,
    )
  )
}

// The shortest message there is, for a person whose name leaves no room for any other
function shortestLines(name: string, context: ShuffleContext): Picks {
  const { pools, selection } = context
  const named = { ...context, name }
  const picks = { ...EMPTY_SELECTION.picks }
  for (const part of [...MIX_PARTS, ...CLOSING]) {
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

// A P.S. that has to be chosen was chosen for one person, so nobody on the list gets it, even when it is locked
function forEveryone(context: ShuffleContext): ShuffleContext {
  const { pools, selection } = context
  return {
    ...context,
    pools: withoutChosenPools(pools),
    selection: withoutChosenLines(selection, pools) ?? selection,
  }
}

function stillWorks(row: BatchRow, context: ShuffleContext): boolean {
  const { pools, limit } = context
  const available = [...MIX_PARTS, ...CLOSING].every((part) => {
    const { candidates } = pools[part]
    return candidates.length === 0
      ? row.picks[part] === null
      : candidates.some((candidate) => candidate.key === row.picks[part])
  })
  return available && (limit === null || countCharacters(rowMessage(row, context).text) <= limit)
}

// Keeps every message that is still allowed and picks new lines for the others, after the details, the lines or
// the format changed. A new row has no lines yet, so it always gets some.
export function refreshBatch(rows: BatchRow[], builder: ShuffleContext, random: Random = Math.random): BatchRow[] {
  const context = forEveryone(builder)
  const picked = new Map<string, Picks>()
  for (const row of rows) if (stillWorks(row, context)) picked.set(row.id, row.picks)

  // The longest greeting first: whatever fits with it fits the shorter ones too, so nobody takes its last free mix
  const waiting = rows
    .filter((row) => !picked.has(row.id))
    .sort((a, b) => countCharacters(b.greeting) - countCharacters(a.greeting))
  for (const row of waiting) {
    const picks = pickLines(row.greeting, [...picked.values()], context, random) ?? shortestLines(row.greeting, context)
    picked.set(row.id, picks)
  }
  return rows.map((row) => {
    const picks = picked.get(row.id) ?? row.picks
    // With other lines, the ones from before a longer greeting are not what they are coming back to
    return picks === row.picks ? row : { ...row, picks, replaced: undefined }
  })
}

// Whether someone on the list has other lines than before. Their details can change without that.
export function hasOtherLines(before: BatchRow[], after: BatchRow[]): boolean {
  const picksOf = new Map(before.map(({ id, picks }) => [id, picks]))
  return after.some(({ id, picks }) => {
    const old = picksOf.get(id)
    return old !== undefined && (Object.keys(picks) as Part[]).some((part) => picks[part] !== old[part])
  })
}

// A message for each name, in the same order. Someone whose message was already copied keeps it, so adding a name
// to the list does not lose track of who is done. The others get new lines, but are greeted as was chosen before.
export function makeBatch(
  names: string[],
  previous: BatchRow[],
  context: ShuffleContext,
  newId: () => string,
  random: Random = Math.random,
): BatchRow[] {
  const copied = previous.filter((row) => row.copiedText !== null)
  const others = previous.filter((row) => row.copiedText === null)
  const take = (from: BatchRow[], name: string): BatchRow | undefined => {
    const index = from.findIndex((row) => row.name === name)
    return index >= 0 ? from.splice(index, 1)[0] : undefined
  }
  const rows = names.map((name): BatchRow => {
    const done = take(copied, name)
    if (done) return done
    const greeting = take(others, name)?.greeting ?? name
    return { id: newId(), name, greeting, picks: EMPTY_SELECTION.picks, copiedText: null }
  })
  return refreshBatch(rows, context, random)
}

// Greets one person another way. Their lines stay, unless a longer greeting leaves no room for them, and then they come
// back with a greeting that does. Not when somebody else has got the same lines since.
export function greetRow(
  rows: BatchRow[],
  id: string,
  greeting: string,
  context: ShuffleContext,
  random: Random = Math.random,
): BatchRow[] {
  const { pools } = context
  const greeted = rows.map((row): BatchRow => {
    if (row.id !== id) return row
    const next = { ...row, greeting }
    if (!row.replaced) return next
    const back = { ...next, picks: row.replaced, replaced: undefined }
    const mix = mixOf(back.picks, pools)
    const taken = rows.some((other) => other.id !== id && mixOf(other.picks, pools) === mix)
    return !taken && stillWorks(back, forEveryone(context)) ? back : next
  })
  const before = greeted.find((row) => row.id === id)
  return refreshBatch(greeted, context, random).map((row) =>
    // The first ones are what they chose, however many greetings they try after that
    row.id === id && before && row.picks !== before.picks ? { ...row, replaced: before.replaced ?? before.picks } : row,
  )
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
    row.greeting,
    rows.map((candidate) => candidate.picks),
    forEveryone(context),
    random,
    row.picks,
  )
  return (
    picks && rows.map((candidate) => (candidate.id === id ? { ...candidate, picks, replaced: undefined } : candidate))
  )
}
