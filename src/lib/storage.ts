import type { Format, PurposeId, Relationship, RequestFrom, SavedFields } from '../content'
import { PURPOSES, REQUEST_FROM, SIGNOFFS } from '../content'
import {
  type ArticleOverride,
  EMPTY_SELECTION,
  isSameLine,
  type LineBreaks,
  type OwnLine,
  type OwnLinePart,
  ownLineProblem,
  type Part,
  type PsLine,
  REPEAT_REASONS,
  type Repeat,
  repeatOf,
  type Selection,
  signoffRepeatOf,
} from './builder'
import type { SentMessage } from './sent'
import type { SetAside } from './set-aside'

// Everything here lives in the visitor's own browser. The recipient's name is never stored, and neither is
// who they are asked to introduce, why, or what you talked about (see MessageFields).
const PROFILE_KEY = 'cold-dm-builder:profile'
const PS_KEY = 'cold-dm-builder:ps'
const SIGNOFFS_KEY = 'cold-dm-builder:signoffs'
const LINES_KEY = 'cold-dm-builder:lines'
const HIDDEN_KEY = 'cold-dm-builder:hidden'
// Not part of the setup that people copy, because it goes to an AI or into a bug report. The setup saved as a file has it.
const SENT_KEY = 'cold-dm-builder:copied'
// Not part of the profile, which goes into the setup that people copy
const SHARE_KEY = 'cold-dm-builder:share-asked'
// The only one in sessionStorage: another tab is for another message
const MESSAGE_KEY = 'cold-dm-builder:message'

export interface Profile {
  fields: SavedFields
  articleOverride: ArticleOverride | null
  // The same, for the role they are hiring for
  hiringArticleOverride: ArticleOverride | null
  purposeId: PurposeId
  relationship: Relationship
  requestFrom: RequestFrom
  format: Format
  // They have LinkedIn Premium, which allows a longer connection request
  premium: boolean
  // The opener can be left out, for a shorter message
  openerOn: boolean
  psOn: boolean
  // A closing such as "Best," above the name
  signoffOn: boolean
  lineBreaks: LineBreaks
  // The first-visit questions have been answered. Until then the page asks them one at a time.
  setupDone: boolean
}

export const DEFAULT_PROFILE: Profile = {
  fields: { role: '', hiringRole: '', companyType: '', company: '', service: '', signature: '' },
  articleOverride: null,
  hiringArticleOverride: null,
  purposeId: 'role',
  relationship: 'new',
  // Nobody has answered yet, so no line may say who sent the request
  requestFrom: 'unsure',
  format: 'dm',
  premium: false,
  openerOn: true,
  psOn: false,
  signoffOn: true,
  // Each part on its own line reads better, so a new visitor starts with the new lines on
  lineBreaks: { opener: true, context: true, ask: true },
  setupDone: false,
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function parseJson(raw: string | null): unknown {
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function parseOverride(value: unknown): ArticleOverride | null {
  if (!isRecord(value) || typeof value.word !== 'string') return null
  return value.article === 'a' || value.article === 'an' ? { word: value.word, article: value.article } : null
}

type Roles = Pick<Profile, 'articleOverride' | 'hiringArticleOverride'> & Pick<SavedFields, 'role' | 'hiringRole'>

// There used to be one role for both purposes. A save from then, or a setup written for then, has it go to the purpose
// it was last used for. When that was another purpose there is no telling, so both get it and nothing is lost.
function parseRoles(saved: Record<string, unknown>, fields: Record<string, unknown>, purposeId: PurposeId): Roles {
  const role = text(fields.role)
  const articleOverride = parseOverride(saved.articleOverride)
  if (fields.hiringRole !== undefined) {
    const hiringArticleOverride = parseOverride(saved.hiringArticleOverride)
    return { role, articleOverride, hiringRole: text(fields.hiringRole), hiringArticleOverride }
  }
  const forHiring = purposeId !== 'role'
  const forLooking = purposeId !== 'hiring'
  return {
    role: forLooking ? role : '',
    articleOverride: forLooking ? articleOverride : null,
    hiringRole: forHiring ? role : '',
    hiringArticleOverride: forHiring ? articleOverride : null,
  }
}

// Anything missing or unrecognised falls back to the default, so an old or hand-edited save cannot break the page
export function parseProfile(raw: string | null): Profile {
  const saved = parseJson(raw)
  if (!isRecord(saved)) return DEFAULT_PROFILE

  const fields = isRecord(saved.fields) ? saved.fields : {}
  const breaks = isRecord(saved.lineBreaks) ? saved.lineBreaks : {}
  const purposeId = PURPOSES.find((purpose) => purpose.id === saved.purposeId)?.id ?? DEFAULT_PROFILE.purposeId
  const { role, hiringRole, articleOverride, hiringArticleOverride } = parseRoles(saved, fields, purposeId)

  return {
    fields: {
      role,
      hiringRole,
      companyType: text(fields.companyType),
      company: text(fields.company),
      service: text(fields.service),
      signature: text(fields.signature),
    },
    articleOverride,
    hiringArticleOverride,
    purposeId,
    relationship: saved.relationship === 'known' ? 'known' : 'new',
    requestFrom: REQUEST_FROM.find(({ value }) => value === saved.requestFrom)?.value ?? DEFAULT_PROFILE.requestFrom,
    format: saved.format === 'request' ? 'request' : 'dm',
    premium: saved.premium === true,
    openerOn: saved.openerOn !== false,
    psOn: saved.psOn === true,
    signoffOn: saved.signoffOn !== false,
    // Only an explicit choice is kept, so a save that never had one gets the default
    lineBreaks: {
      opener: typeof breaks.opener === 'boolean' ? breaks.opener : DEFAULT_PROFILE.lineBreaks.opener,
      context: typeof breaks.context === 'boolean' ? breaks.context : DEFAULT_PROFILE.lineBreaks.context,
      ask: typeof breaks.ask === 'boolean' ? breaks.ask : DEFAULT_PROFILE.lineBreaks.ask,
    },
    // A save from before the questions existed belongs to someone who is already set up
    setupDone: typeof saved.setupDone === 'boolean' ? saved.setupDone : true,
  }
}

// Something about a line that came in from outside: it was left out, or it was kept with a problem
export interface LoadIssue {
  // Which line, as the person would find it: 'Own line 3 ("we met at the con…")'
  what: string
  why: string
  // True when the line was not loaded at all
  skipped: boolean
}

function excerpt(text: unknown): string {
  if (typeof text !== 'string' || !text.trim()) return ''
  const chars = Array.from(text.trim())
  return ` ("${chars.slice(0, 40).join('')}${chars.length > 40 ? '…' : ''}")`
}

function list(values: readonly string[]): string {
  return values.length < 2 ? values.join('') : `${values.slice(0, -1).join(', ')} or ${values[values.length - 1]}`
}

function shown(value: unknown): string {
  return typeof value === 'string'
    ? `"${value}"`
    : JSON.stringify(value) === undefined
      ? 'missing'
      : JSON.stringify(value)
}

const PROFILE_CHOICES = {
  purposeId: PURPOSES.map((purpose) => purpose.id),
  relationship: ['new', 'known'],
  requestFrom: REQUEST_FROM.map(({ value }) => value),
  format: ['dm', 'request'],
} as const

// A choice that parseProfile had to replace. A missing one is fine, a wrong one is worth saying.
export function readProfileIssues(saved: Record<string, unknown>, parsed: Profile): LoadIssue[] {
  return (['purposeId', 'relationship', 'requestFrom', 'format'] as const).flatMap((key) => {
    const value = saved[key]
    const choices: readonly unknown[] = PROFILE_CHOICES[key]
    if (value === undefined || choices.includes(value)) return []
    const allowed = list(PROFILE_CHOICES[key].map((choice) => `"${choice}"`))
    const why = `${shown(value)} must be ${allowed}, so "${parsed[key]}" was used`
    return [{ what: `profile.${key}`, why, skipped: false }]
  })
}

function repeatIssue(what: string, repeat: Repeat): LoadIssue {
  return { what, why: `${REPEAT_REASONS[repeat]}, so it is not used`, skipped: false }
}

export function readPsLines(
  saved: unknown,
  label = 'P.S. line',
  // What a line repeats, given the ones before it
  repeats: (line: PsLine, earlier: PsLine[]) => Repeat | null = () => null,
  // A sign-off is for everyone, so only a P.S. can wait to be chosen
  canWait = true,
): { lines: PsLine[]; issues: LoadIssue[] } {
  const lines: PsLine[] = []
  const issues: LoadIssue[] = []
  if (!Array.isArray(saved)) return { lines, issues }

  saved.forEach((item, index) => {
    const what = `${label} ${index + 1}${isRecord(item) ? excerpt(item.text) : ''}`
    if (!isRecord(item)) {
      issues.push({ what, why: 'it is not an object with an id and a text', skipped: true })
      return
    }
    const problems = [
      ...(typeof item.id === 'string' && item.id ? [] : ['it needs an id, as text']),
      ...(typeof item.text === 'string' ? [] : ['it needs a text, as text']),
    ]
    if (problems.length === 0 && lines.some((line) => line.id === item.id)) {
      problems.push(`the id ${shown(item.id)} is already used by an earlier line`)
    }
    if (problems.length > 0) {
      issues.push({ what, why: problems.join('; '), skipped: true })
      return
    }
    const line: PsLine = {
      id: item.id as string,
      text: item.text as string,
      ...(canWait && item.onlyWhenChosen === true ? { onlyWhenChosen: true } : {}),
    }
    if (item.onlyWhenChosen !== undefined && !(canWait && typeof item.onlyWhenChosen === 'boolean')) {
      const why = canWait
        ? 'onlyWhenChosen must be true or false, so it was treated as false'
        : 'onlyWhenChosen is only for P.S. lines, so it was ignored'
      issues.push({ what, why, skipped: false })
    }
    const repeat = repeats(line, lines)
    if (repeat) issues.push(repeatIssue(what, repeat))
    lines.push(line)
  })
  return { lines, issues }
}

export function readSignoffLines(saved: unknown, hiddenLines: string[]) {
  return readPsLines(saved, 'Sign-off line', (line, earlier) => signoffRepeatOf(line, earlier, hiddenLines), false)
}

export function parsePsLines(raw: string | null): PsLine[] {
  return readPsLines(parseJson(raw)).lines
}

const OWN_PARTS: OwnLinePart[] = ['opener', 'context', 'ask']
const OWN_KEYS = ['id', 'purposeId', 'part', 'relationship', 'text', 'dmOnly', 'requestFrom']
const RELATIONSHIPS_SAVED = ['new', 'known', 'both'] as const
const REQUEST_SENDERS = ['them', 'me'] as const

export function readOwnLines(saved: unknown, hiddenLines: string[] = []): { lines: OwnLine[]; issues: LoadIssue[] } {
  const lines: OwnLine[] = []
  const issues: LoadIssue[] = []
  // What the report calls each line that is kept
  const names: string[] = []
  if (!Array.isArray(saved)) return { lines, issues }

  saved.forEach((item, index) => {
    const what = `Own line ${index + 1}${isRecord(item) ? excerpt(item.text) : ''}`
    if (!isRecord(item)) {
      issues.push({ what, why: 'it is not an object', skipped: true })
      return
    }
    const purpose = PURPOSES.find((candidate) => candidate.id === item.purposeId)
    const part = OWN_PARTS.find((candidate) => candidate === item.part)
    const relationship = RELATIONSHIPS_SAVED.find((candidate) => candidate === item.relationship)

    const problems = [
      ...(typeof item.id === 'string' && item.id ? [] : ['it needs an id, as text']),
      ...(typeof item.text === 'string' ? [] : ['it needs a text, as text']),
      ...(purpose ? [] : [`purposeId ${shown(item.purposeId)} must be ${list(PURPOSES.map((p) => `"${p.id}"`))}`]),
      ...(part ? [] : [`part ${shown(item.part)} must be ${list(OWN_PARTS.map((p) => `"${p}"`))}`]),
      ...(relationship
        ? []
        : [`relationship ${shown(item.relationship)} must be ${list(RELATIONSHIPS_SAVED.map((r) => `"${r}"`))}`]),
    ]
    if (problems.length === 0 && lines.some((line) => line.id === item.id)) {
      problems.push(`the id ${shown(item.id)} is already used by an earlier line`)
    }
    if (problems.length > 0 || !purpose || !part || !relationship) {
      issues.push({ what, why: problems.join('; '), skipped: true })
      return
    }

    const requestFrom = REQUEST_SENDERS.find((candidate) => candidate === item.requestFrom)
    // Another purpose never asks, so the line would never be used
    const usesRequestFrom = requestFrom !== undefined && purpose.asksRequestFrom === true

    // Kept, but something about it will not work as written
    const warnings = [
      ...Object.keys(item)
        .filter((key) => !OWN_KEYS.includes(key))
        .map((key) => `the key "${key}" is not used and was ignored`),
      ...(item.dmOnly === undefined || typeof item.dmOnly === 'boolean'
        ? []
        : ['dmOnly must be true or false, so it was treated as false']),
      ...(item.requestFrom === undefined || usesRequestFrom
        ? []
        : [
            requestFrom
              ? `requestFrom is not used for "${purpose.id}", so it was ignored`
              : `requestFrom must be ${list(REQUEST_SENDERS.map((r) => `"${r}"`))}, so it was ignored`,
          ]),
      ...((item.text as string).trim() ? [] : ['its text is empty']),
      // The report puts the full stop itself
      ...[ownLineProblem(item.text as string, purpose)]
        .filter((problem) => problem !== null)
        .map((problem) => problem.replace(/\.$/, '')),
    ]
    if (warnings.length > 0) issues.push({ what, why: warnings.join('; '), skipped: false })

    names.push(what)
    lines.push({
      id: item.id as string,
      purposeId: purpose.id,
      part,
      relationship,
      text: item.text as string,
      ...(item.dmOnly === true ? { dmOnly: true } : {}),
      ...(usesRequestFrom ? { requestFrom } : {}),
    })
  })

  // After all of them are read, because a line can repeat one that comes later
  lines.forEach((line, index) => {
    const purpose = PURPOSES.find((candidate) => candidate.id === line.purposeId)
    const repeat = purpose && repeatOf(line, { purpose, ownLines: lines, hiddenLines })
    if (repeat) issues.push(repeatIssue(names[index], repeat))
  })
  return { lines, issues }
}

export function parseOwnLines(raw: string | null): OwnLine[] {
  return readOwnLines(parseJson(raw)).lines
}

const BUILT_IN_TEXTS = [
  ...PURPOSES.flatMap(({ openers, context, ask }) => [...openers.new, ...openers.known, ...context, ...ask]).map(
    (line) => line.text,
  ),
  ...SIGNOFFS,
]

// The built-in lines someone hid, by their text. One that the app no longer has is dropped: there is nothing to hide.
export function readHiddenLines(saved: unknown): { lines: string[]; issues: LoadIssue[] } {
  const lines = new Set<string>()
  const issues: LoadIssue[] = []
  if (!Array.isArray(saved)) return { lines: [], issues }

  saved.forEach((item, index) => {
    const what = `Hidden line ${index + 1}${excerpt(item)}`
    if (typeof item !== 'string') {
      issues.push({ what, why: 'it must be the text of a line', skipped: true })
      return
    }
    // As the app writes it, because an AI may have changed the apostrophes
    const line = BUILT_IN_TEXTS.find((text) => isSameLine(text, item))
    if (line) lines.add(line)
    else issues.push({ what, why: 'the app has no line like that, so there is nothing to hide', skipped: true })
  })
  return { lines: [...lines], issues }
}

export function parseHiddenLines(raw: string | null): string[] {
  return readHiddenLines(parseJson(raw)).lines
}

const SENT_PARTS = ['opener', 'context', 'ask', 'signoff', 'ps'] as const

// The messages that were copied. One that does not make sense is dropped.
export function readSent(saved: unknown): SentMessage[] {
  if (!Array.isArray(saved)) return []
  const ids = new Set<string>()
  return saved.flatMap((item): SentMessage[] => {
    if (!isRecord(item) || !isRecord(item.lines)) return []
    const { id, date, lines } = item
    const purpose = PURPOSES.find((candidate) => candidate.id === item.purposeId)
    if (!purpose || typeof id !== 'string' || !id || ids.has(id)) return []
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return []
    ids.add(id)
    return [
      {
        id,
        date,
        purposeId: purpose.id,
        relationship: item.relationship === 'known' ? 'known' : 'new',
        format: item.format === 'request' ? 'request' : 'dm',
        lines: Object.fromEntries(
          SENT_PARTS.flatMap((part) => (typeof lines[part] === 'string' ? [[part, lines[part]]] : [])),
        ),
        replied: item.replied === true,
      },
    ]
  })
}

export function parseSent(raw: string | null): SentMessage[] {
  return readSent(parseJson(raw))
}

// Storage can throw in private windows or when site data is blocked. The app works without it, it just forgets.
export function loadProfile(): Profile {
  try {
    return parseProfile(localStorage.getItem(PROFILE_KEY))
  } catch {
    return DEFAULT_PROFILE
  }
}

export function saveProfile(profile: Profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
  } catch {
    // Nothing to do: the details will not survive a reload
  }
}

export function loadPsLines(): PsLine[] {
  try {
    return parsePsLines(localStorage.getItem(PS_KEY))
  } catch {
    return []
  }
}

export function savePsLines(lines: PsLine[]) {
  try {
    localStorage.setItem(PS_KEY, JSON.stringify(lines))
  } catch {
    // Nothing to do: the P.S. lines will not survive a reload
  }
}

export function loadSignoffLines(): PsLine[] {
  try {
    return parsePsLines(localStorage.getItem(SIGNOFFS_KEY))
  } catch {
    return []
  }
}

export function saveSignoffLines(lines: PsLine[]) {
  try {
    localStorage.setItem(SIGNOFFS_KEY, JSON.stringify(lines))
  } catch {
    // Nothing to do: the sign-off lines will not survive a reload
  }
}

export function loadOwnLines(): OwnLine[] {
  try {
    return parseOwnLines(localStorage.getItem(LINES_KEY))
  } catch {
    return []
  }
}

export function saveOwnLines(lines: OwnLine[]) {
  try {
    localStorage.setItem(LINES_KEY, JSON.stringify(lines))
  } catch {
    // Nothing to do: the lines will not survive a reload
  }
}

export function loadHiddenLines(): string[] {
  try {
    return parseHiddenLines(localStorage.getItem(HIDDEN_KEY))
  } catch {
    return []
  }
}

export function saveHiddenLines(lines: string[]) {
  try {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(lines))
  } catch {
    // Nothing to do: the hidden lines will be back after a reload
  }
}

// Null when nothing was saved, or when it cannot be read
export function loadSent(): SentMessage[] | null {
  try {
    const raw = localStorage.getItem(SENT_KEY)
    return raw === null ? null : parseSent(raw)
  } catch {
    return null
  }
}

export function saveSent(messages: SentMessage[]) {
  try {
    localStorage.setItem(SENT_KEY, JSON.stringify(messages))
  } catch {
    // Nothing to do: the copied messages will not survive a reload
  }
}

// Another tab changed the copied messages, or cleared everything
export function isSentChange(event: StorageEvent): boolean {
  return event.key === SENT_KEY || event.key === null
}

export function loadShareAsked(): boolean {
  try {
    return localStorage.getItem(SHARE_KEY) !== null
  } catch {
    return false
  }
}

export function saveShareAsked() {
  try {
    localStorage.setItem(SHARE_KEY, '1')
  } catch {
    // Nothing to do: it will be asked again after a reload
  }
}

export function clearShareAsked() {
  try {
    localStorage.removeItem(SHARE_KEY)
  } catch {
    // Nothing to do: nothing was saved
  }
}

const PARTS = Object.keys(EMPTY_SELECTION.picks) as Part[]

export function parseSelection(value: unknown): Selection {
  if (!isRecord(value)) return EMPTY_SELECTION
  const picks = isRecord(value.picks) ? value.picks : {}
  const locks = isRecord(value.locks) ? value.locks : {}
  return {
    picks: Object.fromEntries(
      PARTS.map((part) => [part, typeof picks[part] === 'string' ? picks[part] : null]),
    ) as Selection['picks'],
    locks: Object.fromEntries(PARTS.map((part) => [part, locks[part] === true])) as Selection['locks'],
  }
}

// The message in this tab, so that it is still there after a reload. Phones do that on their own when someone goes to
// LinkedIn and comes back. Only which lines they are, as they are written: never the finished text, which has names in it.
export interface OpenMessage {
  selection: Selection
  setAside: SetAside
  // It was copied for the person it was for. Not who that was.
  copied: boolean
}

function parseSetAside(value: unknown): SetAside {
  if (!isRecord(value)) return {}
  const setAside: SetAside = {}
  for (const part of PARTS) {
    const waiting = value[part]
    if (!isRecord(waiting) || typeof waiting.key !== 'string') continue
    const standIn = typeof waiting.standIn === 'string' ? waiting.standIn : null
    setAside[part] = { key: waiting.key, locked: waiting.locked === true, standIn }
  }
  return setAside
}

// Null when there is no message to go back to. Whether its lines can still be used is for the builder to check.
export function parseMessage(raw: string | null): OpenMessage | null {
  const saved = parseJson(raw)
  if (!isRecord(saved) || !isRecord(saved.selection)) return null
  return {
    selection: parseSelection(saved.selection),
    setAside: parseSetAside(saved.setAside),
    copied: saved.copied === true,
  }
}

export function loadMessage(): OpenMessage | null {
  try {
    return parseMessage(sessionStorage.getItem(MESSAGE_KEY))
  } catch {
    return null
  }
}

export function saveMessage({ selection, setAside, copied }: OpenMessage) {
  try {
    sessionStorage.setItem(MESSAGE_KEY, JSON.stringify({ selection, setAside, copied }))
  } catch {
    // Nothing to do: there will be another message after a reload
  }
}

export function clearMessage() {
  try {
    sessionStorage.removeItem(MESSAGE_KEY)
  } catch {
    // Nothing to do: nothing was saved
  }
}
