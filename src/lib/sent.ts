import type { Format, PurposeId, Relationship } from '../content'
import {
  isSameLine,
  type Message,
  MIX_PARTS,
  type Mix,
  type OwnLine,
  type Part,
  type Picks,
  type Pools,
  type PsLine,
} from './builder'

// The messages someone copied, and which of them got a reply. The app cannot know whether a copied message was sent, so
// the page says "copied". Lines are kept as they are written, placeholders and all: who the message was for and what
// was filled in are never part of it.
export interface SentMessage {
  id: string
  // Local, as "2026-12-22"
  date: string
  purposeId: PurposeId
  relationship: Relationship
  format: Format
  // Only the parts that were in the message
  lines: Partial<Record<Part, string>>
  replied: boolean
}

// The oldest ones go first. All the apps on this address share the browser's storage, so it cannot grow for ever.
export const MAX_SENT = 500

export function localDate(now: Date): string {
  const two = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

interface UserLines {
  ownLines: OwnLine[]
  signoffLines: PsLine[]
  psLines: PsLine[]
}

// The line behind a key, as it is written. A built-in line is its own key.
export function writtenLine(part: Part, key: string, { ownLines, signoffLines, psLines }: UserLines): string | null {
  if (part === 'ps') return psLines.find((line) => line.id === key)?.text ?? null
  if (!key.startsWith('own:')) return key
  const lines: PsLine[] = part === 'signoff' ? signoffLines : ownLines
  return lines.find((line) => `own:${line.id}` === key)?.text ?? null
}

// What was in a message. A part that only showed a note, such as a sign-off without a name, was not.
export function linesIn(message: Message, picks: Picks, userLines: UserLines): SentMessage['lines'] {
  const lines: SentMessage['lines'] = {}
  for (const { kind, part } of message.segments) {
    const key = part && picks[part]
    if (kind !== 'part' || !key) continue
    const line = writtenLine(part, key, userLines)
    if (line) lines[part] = line
  }
  return lines
}

const PARTS: Part[] = ['opener', 'context', 'ask', 'signoff', 'ps']

// Adds a copied message. One with the same id is an earlier copy for the same person, so the new one replaces it,
// unless that one got a reply: then it is the one they answered.
export function recordSent(list: SentMessage[], message: SentMessage): SentMessage[] {
  const earlier = list.find(({ id }) => id === message.id)
  if (earlier && (earlier.replied || PARTS.every((part) => earlier.lines[part] === message.lines[part]))) return list
  return [...list.filter((other) => other !== earlier), message].slice(-MAX_SENT)
}

// Puts copied messages from a saved file together with the ones here. The same one is kept once, as it is here, unless
// only the one in the file got a reply: then that is the one they answered.
export function mergeSent(list: SentMessage[], loaded: SentMessage[]): SentMessage[] {
  const inFile = new Map(loaded.map((message) => [message.id, message]))
  const here = new Set(list.map(({ id }) => id))
  const kept = list.map((message) => {
    const other = inFile.get(message.id)
    return other?.replied && !message.replied ? other : message
  })
  // Only the day is known. On the same day the ones from here count as the latest, because this is where they write now.
  return [...loaded.filter(({ id }) => !here.has(id)), ...kept]
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .slice(-MAX_SENT)
}

export function setReplied(list: SentMessage[], id: string, replied: boolean): SentMessage[] {
  return list.map((message) => (message.id === id ? { ...message, replied } : message))
}

// How many copied messages a new one should not be like
const RECENT = 10

// The latest messages copied for a purpose, as the lines that can be picked now. A line that cannot be is null.
// Which of them got a reply makes no difference.
export function recentMixes(list: SentMessage[], purposeId: PurposeId, pools: Pools, userLines: UserLines): Mix[] {
  return list
    .filter((message) => message.purposeId === purposeId)
    .slice(-RECENT)
    .map(({ lines }) => {
      const mix: Mix = { opener: null, context: null, ask: null }
      for (const part of MIX_PARTS) {
        const copied = lines[part]
        if (copied === undefined) continue
        const same = ({ key }: { key: string }) => isSameLine(writtenLine(part, key, userLines) ?? '', copied)
        mix[part] = pools[part].candidates.find(same)?.key ?? null
      }
      return mix
    })
}

export interface LineUse {
  copied: number
  replies: number
}

// How often a line was copied and answered. Openers, context lines and asks count for one purpose, because the same
// words can do well in one and not in another. Sign-offs and P.S. lines are the same for every purpose.
export function lineUse(list: SentMessage[], part: Part, text: string, purposeId: PurposeId): LineUse {
  const everywhere = part === 'signoff' || part === 'ps'
  const used = list.filter((message) => {
    const line = message.lines[part]
    return line !== undefined && (everywhere || message.purposeId === purposeId) && isSameLine(line, text)
  })
  return { copied: used.length, replies: used.filter((message) => message.replied).length }
}

// Enough of a message to recognise it by. What was filled in is not known any more, so it shows as "…".
export function sentText({ lines }: SentMessage): string {
  return [lines.opener, lines.context, lines.ask, lines.ps]
    .filter((line) => line !== undefined)
    .map((line) =>
      line
        .replace(/\{[^}]*\}/g, '…')
        .replace(/…\.$/, '…')
        .trim(),
    )
    .join(' ')
}
