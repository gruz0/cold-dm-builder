import {
  type FieldId,
  type Fields,
  type Format,
  fieldNoteName,
  isMessageField,
  type Line,
  PLACEHOLDER_FIELDS,
  type Purpose,
  type PurposeId,
  type Relationship,
  type RequestFrom,
  type RequestSender,
  SIGNOFFS,
} from '../content'

// How long a connection request can be. LinkedIn's help page says 200, and its own form allows 300 with Premium.
export const REQUEST_LIMIT = 200
export const PREMIUM_REQUEST_LIMIT = 300
// What to do when a connection request will not fit, said wherever that is reported
export const FIT_ADVICE = 'Shorten your details, or switch off or unlock a part.'

export type Part = 'opener' | 'context' | 'ask' | 'signoff' | 'ps'

// In the order they appear in the message
const PARTS: Part[] = ['opener', 'context', 'ask', 'signoff', 'ps']

export const PART_LABELS: Record<Part, string> = {
  opener: 'Opener',
  context: 'Context',
  ask: 'Ask',
  signoff: 'Sign-off',
  ps: 'P.S.',
}

// ---------------------------------------------------------------------------
// Characters

// Counts what the person will see: one per code point, so an emoji or a non-Latin letter is one
export function countCharacters(text: string): number {
  return Array.from(text).length
}

// ---------------------------------------------------------------------------
// "a" or "an" in front of the role

export type Article = 'a' | 'an'

// Remembers a correction for one role. It only applies while the role starts with the same word.
export interface ArticleOverride {
  word: string
  article: Article
}

// "a founding engineer" when they typed the article too. It needs a word after it, so "A" on its own is a role.
const TYPED_ARTICLE = /^(an?)\s+(?=\S)/i

function withoutArticle(role: string): string {
  return role.trim().replace(TYPED_ARTICLE, '')
}

function firstWord(role: string): string {
  return withoutArticle(role).split(/\s+/)[0]?.toLowerCase() ?? ''
}

// The one they typed, or a guess from the first letter. The guess is wrong for "a UX designer" and "an MBA intern", hence
// the override.
export function guessArticle(role: string): Article {
  const typed = TYPED_ARTICLE.exec(role.trim())
  if (typed) return typed[1].toLowerCase() as Article
  return /^[aeiou]/i.test(role.trim()) ? 'an' : 'a'
}

export function resolveArticle(role: string, override: ArticleOverride | null): Article {
  if (override && override.word === firstWord(role)) return override.article
  return guessArticle(role)
}

// The override after the user flips the toggle. Going back to what the guess says clears it.
export function toggleArticle(role: string, override: ArticleOverride | null): ArticleOverride | null {
  const word = firstWord(role)
  if (!word) return override
  const next: Article = resolveArticle(role, override) === 'a' ? 'an' : 'a'
  return next === guessArticle(role) ? null : { word, article: next }
}

// ---------------------------------------------------------------------------
// Placeholders

function fieldFor(name: string): FieldId | undefined {
  return Object.hasOwn(PLACEHOLDER_FIELDS, name) ? PLACEHOLDER_FIELDS[name] : undefined
}

export function placeholdersIn(text: string): string[] {
  return Array.from(text.matchAll(/\{([^}]*)\}/g), (match) => match[1])
}

// The fields a line needs that are still empty. An unknown placeholder can never be filled in.
function missingFields(text: string, fields: Fields): FieldId[] {
  const missing = new Set<FieldId>()
  for (const name of placeholdersIn(text)) {
    const field = fieldFor(name)
    if (field && !fieldValue(field, fields)) missing.add(field)
  }
  return [...missing]
}

function hasUnknownPlaceholder(text: string): boolean {
  return placeholdersIn(text).some((name) => !fieldFor(name))
}

// Lines put their own word before these, so one typed with it would say it twice. They can also be followed by a comma or
// a question mark, so they lose their own full stop.
const LEADING_WORD: Partial<Record<FieldId, RegExp>> = {
  reason: /^about\s+/i,
  topic: /^about\s+/i,
  highlight: /^about\s+/i,
  project: /^on\s+/i,
}

// A comma at the end comes from copying a name or a list, and the line has its own punctuation
function withoutTrailingComma(value: string): string {
  return value.trim().replace(/[\s,;]+$/, '')
}

// What they do comes after "I", which is also in the line. "I'm a designer" becomes "am a designer", and a verb that starts
// with a capital loses it. "QA" and "iOS" stay as they are.
function serviceValue(value: string): string {
  return value
    .replace(/^I['’]m\s+/i, 'am ')
    .replace(/^I\s+/i, '')
    .replace(/^[A-Z][a-z]+(?=\s|$)/, (verb) => verb.toLowerCase())
}

// As it reads inside a line
function fieldValue(field: FieldId, fields: Fields): string {
  const value = withoutTrailingComma(fields[field])
  if (field === 'role') return withoutArticle(value)
  if (field === 'service') return serviceValue(value)
  const leading = LEADING_WORD[field]
  if (leading) return value.replace(leading, '').replace(/[.!?]+$/, '')
  return value
}

// "Sales role" in a line that says "role" or "job" itself would say it twice
const JOB_WORD = /\b(role|job|position)\b/i
const TRAILING_JOB_WORD = /\s+(role|job|position)$/i

// A detail as it reads inside this line, without the article
function valueIn(text: string, field: FieldId, fields: Fields): string {
  const value = fieldValue(field, fields)
  const saysJob = JOB_WORD.test(text.replace(/\{[^}]*\}/g, ''))
  return field === 'role' && saysJob ? value.replace(TRAILING_JOB_WORD, '') : value
}

// Fills in a line, or returns null when a field it needs is empty
export function fillLine(text: string, fields: Fields, article: Article): string | null {
  if (hasUnknownPlaceholder(text) || missingFields(text, fields).length > 0) return null

  return text
    .replace(/\{([^}]*)\}/g, (_, name: string) => {
      const value = valueIn(text, fieldFor(name) as FieldId, fields)
      return name === 'a:role' ? `${article} ${value}` : value
    })
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/([.!?])[.!?]+$/, '$1') // "…at Acme Inc." + the line's own full stop
}

// ---------------------------------------------------------------------------
// Pools: the lines a part can pick from right now

export interface Candidate {
  // Stable while the user edits fields: the template for built-in lines, the id for a P.S. line
  key: string
  text: string
  // From PsLine: a random pick never takes it
  onlyWhenChosen?: boolean
}

// A line that exists for this part but cannot be used right now, and why
interface Unavailable {
  key: string
  // As written, placeholders and all
  text: string
  reason: string
}

export interface Pool {
  candidates: Candidate[]
  // Lines the user can see but not pick yet: a detail is missing, or they are for direct messages only
  unavailable: Unavailable[]
  // Built-in lines the user never wants to see again. They can be brought back from the list.
  hidden: Candidate[]
  // Shown in the part's place while there is nothing to pick
  note: string
  // The same for the whole message, which cannot be copied without this line. Only when details are missing.
  copyNote?: string
  // The first field the note asks for, so the page can take the user there
  field?: FieldId
  // Every field the note asks for
  missing?: FieldId[]
  // The note is about lines to add or show again, so the page can open the part's panel
  opensPanel?: boolean
}

const OFF_POOL: Pool = { candidates: [], unavailable: [], hidden: [], note: '' }

export function isOwnKey(key: string): boolean {
  return key.startsWith('own:')
}

// A line the user wrote for a part that is the same for every purpose. Used for the P.S. and the sign-off.
export interface PsLine {
  id: string
  text: string
  // For a P.S. that is not for everyone: it is only used when picked by hand, and only for that one person
  onlyWhenChosen?: boolean
}

// A line the user wrote. It is picked together with the built-in lines of its purpose.
export type OwnLinePart = 'opener' | 'context' | 'ask'

export interface OwnLine {
  id: string
  purposeId: PurposeId
  part: OwnLinePart
  // Openers are for one relationship; a context or ask can be for both
  relationship: Relationship | 'both'
  text: string
  // The line assumes you're already connected, so it cannot open a connection request
  dmOnly?: boolean
  // The line is only for when they, or you, sent the connection request
  requestFrom?: RequestSender
}

// The placeholders a purpose can use in its own lines, as they are typed
export function placeholdersFor(purpose: Purpose): string[] {
  return Object.entries(PLACEHOLDER_FIELDS)
    .filter(([, field]) => purpose.fields.some((spec) => spec.id === field))
    .map(([name]) => `{${name}}`)
}

// Why a user's own line cannot be used and what to do about it, or null when it can be used
export function ownLineProblem(text: string, purpose: Purpose): string | null {
  const known = placeholdersFor(purpose)
  const fix =
    known.length > 0
      ? `Use ${[known.slice(0, -1).join(', '), known[known.length - 1]].filter(Boolean).join(' or ')} instead, or remove it.`
      : 'Remove it, because this purpose has no placeholders.'
  for (const name of placeholdersIn(text)) {
    const field = fieldFor(name)
    if (!field) return `{${name}} is not a placeholder this app knows. ${fix}`
    if (!purpose.fields.some((spec) => spec.id === field))
      return `{${name}} needs a field that “${purpose.label}” does not have. ${fix}`
  }
  return null
}

export interface Settings {
  purpose: Purpose
  relationship: Relationship
  requestFrom: RequestFrom
  format: Format
  fields: Fields
  articleOverride: ArticleOverride | null
  openerOn: boolean
  psOn: boolean
  psLines: PsLine[]
  signoffOn: boolean
  signoffLines: PsLine[]
  ownLines: OwnLine[]
  // The text of each built-in line that must not be picked, wherever that line is used
  hiddenLines: string[]
}

export type Pools = Record<Part, Pool>

export function effectiveRelationship(purpose: Purpose, relationship: Relationship): Relationship {
  return purpose.relationship ?? relationship
}

// Callers put the result in Settings, so a saved "connection request" does not apply to a purpose without it
export function effectiveFormat(purpose: Purpose, format: Format): Format {
  return purpose.format ?? format
}

// The most characters a message can have, or null when it does not matter
export function limitFor(format: Format, premium: boolean): number | null {
  if (format !== 'request') return null
  return premium ? PREMIUM_REQUEST_LIMIT : REQUEST_LIMIT
}

// Why a shuffle in a connection request did nothing
export function nothingFits(limit: number): string {
  return `No other line fits in ${limit} characters. ${FIT_ADVICE}`
}

export function join(items: string[]): string {
  if (items.length < 2) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

// Whether two lines would read the same: spaces, capitals and the kind of apostrophe do not make another line
export function isSameLine(a: string, b: string): boolean {
  const plain = (text: string) => text.replace(/\s+/g, ' ').replace(/[‘’]/g, "'").trim().toLowerCase()
  return plain(a) === plain(b)
}

// What a user's own line says again: a built-in line, one they hid, or another line of their own. The repeat is left
// out, because the same line twice would be picked twice as often, and a hidden one would keep coming back.
export type Repeat = 'built-in' | 'hidden' | 'own'

// For the diagnosis and the report of a load
export const REPEAT_REASONS: Record<Repeat, string> = {
  'built-in': 'it is the same as a built-in line',
  hidden: 'it is the same as a built-in line that is hidden',
  own: 'it is the same as another own line',
}

// Beside a line that is saved already
export const REPEAT_NOTES: Record<Repeat, string> = {
  'built-in': 'Same as a built-in line, so it isn’t used.',
  hidden: 'You hid this line, so it isn’t used.',
  own: 'Same as another of your lines, so it isn’t used.',
}

// Instead of saving a new one
const REPEAT_PROBLEMS: Record<Repeat, string> = {
  'built-in': 'You already have this line. Change it a bit more.',
  hidden: 'You hid this line. Show it again instead, or change yours a bit more.',
  own: 'You already have this line. Change it a bit more.',
}

// A line that may not be saved yet
type Draft<L extends { id: string }> = Omit<L, 'id'> & { id?: string }

type RepeatSettings = Pick<Settings, 'purpose' | 'ownLines' | 'hiddenLines'>

// Whether a line fits who sent the request. One that says nothing about it always does.
function fitsRequestFrom(line: { requestFrom?: RequestSender }, requestFrom: RequestFrom): boolean {
  return !line.requestFrom || line.requestFrom === requestFrom
}

function builtInLines(
  part: OwnLinePart,
  purpose: Purpose,
  relationship: Relationship,
  requestFrom: RequestFrom,
): Line[] {
  const lines = part === 'opener' ? purpose.openers[relationship] : purpose[part]
  return lines.filter((line) => (!line.only || line.only === relationship) && fitsRequestFrom(line, requestFrom))
}

function relationshipsOf(line: Draft<OwnLine>, purpose: Purpose): Relationship[] {
  if (purpose.relationship) return [purpose.relationship]
  return line.relationship === 'both' ? ['new', 'known'] : [line.relationship]
}

// What an own line repeats when these answers are selected. Of two own lines that say the same, the first one is
// used, unless only the other can go in a connection request too.
function repeatIn(
  relationship: Relationship,
  requestFrom: RequestFrom,
  line: Draft<OwnLine>,
  { purpose, ownLines, hiddenLines }: RepeatSettings,
): Repeat | null {
  if (!line.text.trim() || ownLineProblem(line.text, purpose)) return null
  const builtIn = builtInLines(line.part, purpose, relationship, requestFrom).find(({ text }) =>
    isSameLine(text, line.text),
  )
  if (builtIn) return hiddenLines.includes(builtIn.text) ? 'hidden' : 'built-in'

  const index = ownLines.findIndex(({ id }) => id === line.id)
  const isRepeat = ownLines.some((other, otherIndex) => {
    if (other.id === line.id || other.purposeId !== purpose.id || other.part !== line.part) return false
    if (!isSameLine(other.text, line.text) || !relationshipsOf(other, purpose).includes(relationship)) return false
    if (!fitsRequestFrom(other, requestFrom)) return false
    // Capitals matter in a placeholder, so the other one can be broken while this one works
    if (ownLineProblem(other.text, purpose)) return false
    return !!other.dmOnly === !!line.dmOnly ? index < 0 || otherIndex < index : !!line.dmOnly
  })
  return isRepeat ? 'own' : null
}

// What an own line of this purpose repeats wherever it could be used, or null when there is a place for it
export function repeatOf(line: Draft<OwnLine>, settings: RepeatSettings): Repeat | null {
  // A line for whoever sent the request has a place unless it repeats one that is for either too, and those are the ones
  // left when nobody is sure
  const requestFrom = line.requestFrom ?? 'unsure'
  const repeats = relationshipsOf(line, settings.purpose).map((relationship) =>
    repeatIn(relationship, requestFrom, line, settings),
  )
  return repeats.includes(null) ? null : repeats[0]
}

// The same for a sign-off, which has no purpose or relationship
export function signoffRepeatOf(line: Draft<PsLine>, lines: PsLine[], hiddenLines: string[]): Repeat | null {
  if (!line.text.trim()) return null
  const builtIn = SIGNOFFS.find((text) => isSameLine(text, line.text))
  if (builtIn) return hiddenLines.includes(builtIn) ? 'hidden' : 'built-in'
  const index = lines.findIndex(({ id }) => id === line.id)
  const earlier = index < 0 ? lines : lines.slice(0, index)
  return earlier.some(({ text }) => isSameLine(text, line.text)) ? 'own' : null
}

// Why a new line cannot be saved, or null when it can
export function newLineProblem(line: Draft<OwnLine>, settings: RepeatSettings): string | null {
  const problem = ownLineProblem(line.text, settings.purpose)
  if (problem) return problem
  const repeat = repeatOf(line, settings)
  return repeat && REPEAT_PROBLEMS[repeat]
}

// Why one of their own lines cannot be changed to this, or null when it can
export function editProblem(line: OwnLine, text: string, settings: RepeatSettings): string | null {
  // Without the line itself, which a change of capitals would repeat
  const ownLines = settings.ownLines.filter(({ id }) => id !== line.id)
  return newLineProblem({ ...line, id: undefined, text }, { ...settings, ownLines })
}

export function newSignoffProblem(text: string, lines: PsLine[], hiddenLines: string[]): string | null {
  const repeat = signoffRepeatOf({ text }, lines, hiddenLines)
  return repeat && REPEAT_PROBLEMS[repeat]
}

// Why one of the user's own lines is not in play right now, or null when it is
function ownLineSkipReason(line: OwnLine, settings: Settings): string | null {
  const { purpose } = settings
  if (line.purposeId !== purpose.id) return 'it belongs to another purpose'
  if (!line.text.trim()) return 'it is empty'
  const problem = ownLineProblem(line.text, purpose)
  if (problem) return problem
  const relationship = effectiveRelationship(purpose, settings.relationship)
  // A purpose for one relationship has no choice to make, so what the line says does not matter
  if (!purpose.relationship && line.relationship !== 'both' && line.relationship !== relationship) {
    return `it is for "${line.relationship}" but "${relationship}" is selected`
  }
  if (!fitsRequestFrom(line, settings.requestFrom)) {
    return `it is for requestFrom "${line.requestFrom}" but "${settings.requestFrom}" is selected`
  }
  const repeat = repeatIn(relationship, settings.requestFrom, line, settings)
  return repeat && REPEAT_REASONS[repeat]
}

function ownLineBlockedByFormat(line: OwnLine, settings: Settings): boolean {
  return line.dmOnly === true && settings.format === 'request'
}

export interface OwnLineReport {
  id: string
  part: OwnLinePart
  used: boolean
  // Why it is not used
  reason: string | null
}

// For debugging: every own line and whether the builder can pick it right now
export function explainOwnLines(settings: Settings): OwnLineReport[] {
  return settings.ownLines.map((line) => {
    const reason =
      ownLineSkipReason(line, settings) ??
      (ownLineBlockedByFormat(line, settings) ? 'it is for direct messages only' : null)
    return { id: line.id, part: line.part, used: reason === null, reason }
  })
}

// The same for the sign-offs
export function explainSignoffLines({
  signoffLines,
  hiddenLines,
}: Pick<Settings, 'signoffLines' | 'hiddenLines'>): Omit<OwnLineReport, 'part'>[] {
  return signoffLines.map((line) => {
    const repeat = signoffRepeatOf(line, signoffLines, hiddenLines)
    const reason = line.text.trim() ? repeat && REPEAT_REASONS[repeat] : 'it is empty'
    return { id: line.id, used: reason === null, reason }
  })
}

interface Source {
  key: string
  text: string
  // For direct messages only, and the format is a connection request
  blocked: boolean
  // A built-in line the user hid
  hidden: boolean
}

function lineSources(part: OwnLinePart, settings: Settings): Source[] {
  const relationship = effectiveRelationship(settings.purpose, settings.relationship)
  const sources: Source[] = builtInLines(part, settings.purpose, relationship, settings.requestFrom).map((line) => ({
    key: line.text,
    text: line.text,
    blocked: !!line.dmOnly && settings.format === 'request',
    hidden: settings.hiddenLines.includes(line.text),
  }))

  for (const line of settings.ownLines) {
    if (line.part === part && ownLineSkipReason(line, settings) === null) {
      sources.push({
        key: `own:${line.id}`,
        text: line.text,
        blocked: ownLineBlockedByFormat(line, settings),
        hidden: false,
      })
    }
  }
  return sources
}

type CopySettings = Pick<Settings, 'purpose' | 'fields' | 'articleOverride'>

function fieldsIn(text: string): FieldId[] {
  return [...new Set(placeholdersIn(text).flatMap((name) => fieldFor(name) ?? []))]
}

// What someone starts from when they edit a line, built in or their own: the sentence as it reads in the message. A line with a detail
// that is never saved keeps its placeholders, because their version is saved, and is used for other people too.
export function editableText(original: string, { fields, articleOverride }: CopySettings): string {
  if (fieldsIn(original).some(isMessageField)) return original
  return fillLine(original, fields, resolveArticle(fields.role, articleOverride)) ?? original
}

// Puts the placeholder of one detail back wherever that detail is still in the text
function putBack(field: FieldId, value: string, article: Article, text: string): string {
  const name = Object.keys(PLACEHOLDER_FIELDS).find((key) => PLACEHOLDER_FIELDS[key] === field)
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const withArticle = field === 'role' ? `(${article} )?` : '()'
  // Whole words only, and not inside a placeholder
  const found = new RegExp(`(?<![\\p{L}\\p{N}_{])${withArticle}${escaped}(?![\\p{L}\\p{N}_}])`, 'gu')
  return text.replace(found, (match, typedArticle: string | undefined, offset: number) => {
    // "…at Acme Inc." has one full stop for two, and another company needs the one of the line
    const stop = /[.!?]$/.test(value) && offset + match.length === text.length ? '.' : ''
    return `{${typedArticle ? 'a:' : ''}${name}}${stop}`
  })
}

export interface EditedCopy {
  // What to save: the details they left alone are placeholders again, so the line still changes with them
  text: string
  // What becomes of the details in the line, or null when it has none
  hint: string | null
}

const ANY_OF = new Intl.ListFormat('en-GB', { type: 'disjunction' })

// Reads what someone made of a line, starting from `editableText`
export function readCopy(original: string, typed: string, settings: CopySettings): EditedCopy {
  const { purpose, fields, articleOverride } = settings
  const inOriginal = fieldsIn(original)
  if (inOriginal.length === 0) return { text: typed.trim(), hint: null }
  if (editableText(original, settings) === original) {
    const names = [...new Set(placeholdersIn(original))].map((name) => `{${name}}`)
    return { text: typed.trim(), hint: `Your details go where it says ${names.join(' and ')}.` }
  }

  const article = resolveArticle(fields.role, articleOverride)
  const values = inOriginal
    .map((field) => ({ field, value: valueIn(original, field, fields).replace(/\s+/g, ' ') }))
    // One detail can have another inside it
    .sort((a, b) => b.value.length - a.value.length)
  let text = typed.trim()
  const wanted = fillLine(text, fields, article)
  for (const { field, value } of values) {
    const next = putBack(field, value, article, text)
    // The message has to say exactly what they typed
    if (fillLine(next, fields, article) === wanted) text = next
  }

  const kept = fieldsIn(text)
  const fixed = inOriginal.filter((field) => !kept.includes(field))
  const named = (list: FieldId[]) => ANY_OF.format(list.map((field) => fieldNoteName(field, purpose)))
  return {
    text,
    hint:
      fixed.length > 0
        ? `If you change ${named(fixed)} later, your version stays as it is.`
        : `If you change ${named(inOriginal)} later, your version changes too.`,
  }
}

// Why an edited copy of a built-in line cannot be saved, or null when it can
export function copyProblem(part: OwnLinePart, text: string, settings: Settings): string | null {
  const problem = ownLineProblem(text, settings.purpose)
  if (problem) return problem
  const same = lineSources(part, settings).find((line) => isSameLine(line.text, text))
  if (!same) return null
  return REPEAT_PROBLEMS[same.hidden ? 'hidden' : isOwnKey(same.key) ? 'own' : 'built-in']
}

// The user's own version of a built-in line. It can be used where the original can. Null when there is no such line.
export function copyBuiltIn(
  part: OwnLinePart,
  key: string,
  text: string,
  id: string,
  settings: Settings,
): OwnLine | null {
  const { purpose } = settings
  const relationship = effectiveRelationship(purpose, settings.relationship)
  const lines = part === 'opener' ? purpose.openers[relationship] : purpose[part]
  const original = lines.find((line) => line.text === key)
  if (!original) return null
  return {
    id,
    purposeId: purpose.id,
    part,
    relationship: part === 'opener' ? relationship : (original.only ?? 'both'),
    text: text.trim(),
    ...(original.dmOnly ? { dmOnly: true } : {}),
    ...(original.requestFrom ? { requestFrom: original.requestFrom } : {}),
  }
}

function allHiddenNote(part: Part): string {
  return `You hid every ${PART_LABELS[part].toLowerCase()} that fits here. Show one again, or write your own.`
}

function builtInPool(part: OwnLinePart, settings: Settings): Pool {
  const everything = lineSources(part, settings)
  const sources = everything.filter((line) => !line.hidden)
  const article = resolveArticle(settings.fields.role, settings.articleOverride)
  const candidates: Candidate[] = []
  const unavailable: Unavailable[] = []

  for (const line of sources) {
    if (line.blocked) {
      unavailable.push({ key: line.key, text: line.text, reason: 'For direct messages only.' })
      continue
    }
    const text = fillLine(line.text, settings.fields, article)
    if (text) {
      candidates.push({ key: line.key, text })
    } else {
      const needs = join(
        missingFields(line.text, settings.fields).map((field) => fieldNoteName(field, settings.purpose)),
      )
      unavailable.push({ key: line.key, text: line.text, reason: `Add ${needs} to use it.` })
    }
  }

  const hidden = everything
    .filter((line) => line.hidden)
    .map(({ key, text }) => ({ key, text: fillLine(text, settings.fields, article) ?? text }))
  const usable = (line: Source) => !line.blocked
  if (!sources.some(usable) && everything.some(usable)) {
    return { candidates, unavailable, hidden, note: allHiddenNote(part), opensPanel: true }
  }

  // Name the fields the closest line is still waiting for
  let needed: FieldId[] | null = null
  for (const line of sources.filter(usable)) {
    const missing = missingFields(line.text, settings.fields)
    if (!needed || missing.length < needed.length) needed = missing
  }
  if (!needed?.length) {
    return { candidates, unavailable, hidden, note: 'There is no line for this combination yet.' }
  }
  const add = `Add ${join(needed.map((field) => fieldNoteName(field, settings.purpose)))}`
  return {
    candidates,
    unavailable,
    hidden,
    note: `${add} to get this line.`,
    copyNote: `${add} to copy this message.`,
    field: needed[0],
    missing: needed,
  }
}

function psPool(settings: Settings): Pool {
  const candidates = settings.psLines
    .map((line) => ({
      key: line.id,
      text: psText(line.text),
      ...(line.onlyWhenChosen ? { onlyWhenChosen: true } : {}),
    }))
    .filter((candidate) => candidate.text !== '')
  // With lines to choose from, there is only nothing in the message when none of them may be picked at random
  const note =
    candidates.length > 0 ? 'Choose a P.S. for this person, or leave it out.' : 'Add a P.S. line to use one here.'
  return { candidates, unavailable: [], hidden: [], note, opensPanel: true }
}

// The built-in closings, then the user's own. A closing is one line, so any line breaks become spaces.
function signoffPool(settings: Settings): Pool {
  const builtIn: Candidate[] = SIGNOFFS.map((text) => ({ key: text, text }))
  const isHidden = ({ key }: Candidate) => settings.hiddenLines.includes(key)
  const candidates = builtIn.filter((line) => !isHidden(line))
  for (const line of settings.signoffLines) {
    if (signoffRepeatOf(line, settings.signoffLines, settings.hiddenLines)) continue
    const text = line.text.replace(/\s+/g, ' ').trim()
    if (text) candidates.push({ key: `own:${line.id}`, text })
  }
  // The app has closings of its own, so there is only nothing to pick when they are all hidden
  return {
    candidates,
    unavailable: [],
    hidden: builtIn.filter(isHidden),
    note: allHiddenNote('signoff'),
    opensPanel: candidates.length === 0,
  }
}

// A P.S. line may or may not start with "P.S." already
function psText(text: string): string {
  const trimmed = text.replace(/\s+/g, ' ').trim()
  if (!trimmed) return ''
  return /^p\.?\s?s\.?(\s|$)/i.test(trimmed) ? trimmed : `P.S. ${trimmed}`
}

export function buildPools(settings: Settings): Pools {
  return {
    opener: settings.openerOn ? builtInPool('opener', settings) : OFF_POOL,
    context: builtInPool('context', settings),
    ask: builtInPool('ask', settings),
    signoff: settings.signoffOn ? signoffPool(settings) : OFF_POOL,
    ps: settings.psOn ? psPool(settings) : OFF_POOL,
  }
}

// Which optional parts are in the message
export interface Switches {
  openerOn: boolean
  signoffOn: boolean
  psOn: boolean
}

function visibleParts({ openerOn, signoffOn, psOn }: Switches): Part[] {
  return PARTS.filter((part) =>
    part === 'opener' ? openerOn : part === 'signoff' ? signoffOn : part === 'ps' ? psOn : true,
  )
}

// ---------------------------------------------------------------------------
// What is picked and what is locked

export type Picks = Record<Part, string | null>
export type Locks = Record<Part, boolean>

export interface Selection {
  picks: Picks
  locks: Locks
}

export type Random = () => number

export const EMPTY_SELECTION: Selection = {
  picks: { opener: null, context: null, ask: null, signoff: null, ps: null },
  locks: { opener: false, context: false, ask: false, signoff: false, ps: false },
}

function randomItem<T>(items: T[], random: Random): T {
  return items[Math.floor(random() * items.length)]
}

// The lines a random pick can take
function randomCandidates(pool: Pool): Candidate[] {
  return pool.candidates.filter((candidate) => !candidate.onlyWhenChosen)
}

// Without the lines that were chosen for one person, for a message to someone else. Null when there are none.
export function withoutChosenLines(selection: Selection, pools: Pools): Selection | null {
  const chosen = PARTS.filter((part) =>
    pools[part].candidates.some((candidate) => candidate.onlyWhenChosen && candidate.key === selection.picks[part]),
  )
  if (chosen.length === 0) return null
  const picks = { ...selection.picks }
  const locks = { ...selection.locks }
  for (const part of chosen) {
    picks[part] = null
    locks[part] = false
  }
  return { picks, locks }
}

// The same pools, without the lines that have to be chosen for each person
export function withoutChosenPools(pools: Pools): Pools {
  return Object.fromEntries(
    PARTS.map((part) => [part, { ...pools[part], candidates: randomCandidates(pools[part]) }]),
  ) as Pools
}

// Keeps every pick that is still allowed, picks again where it is not or where nothing was picked yet.
// A lock does not outlive its line.
export function reconcile(selection: Selection, pools: Pools, random: Random = Math.random): Selection {
  const picks = { ...selection.picks }
  const locks = { ...selection.locks }

  for (const part of PARTS) {
    const { candidates } = pools[part]
    if (picks[part] && candidates.some((candidate) => candidate.key === picks[part])) continue

    const options = randomCandidates(pools[part])
    picks[part] = options.length > 0 ? randomItem(options, random).key : null
    locks[part] = false
  }

  return { picks, locks }
}

// What to say when another answer took away lines that were locked, or null when every lock is still there
export function droppedLocksNotice(before: Locks, after: Locks, switches: Switches): string | null {
  const parts = visibleParts(switches).filter((part) => before[part] && !after[part])
  if (parts.length === 0) return null
  const names = join(parts.map((part) => (part === 'ps' ? PART_LABELS[part] : PART_LABELS[part].toLowerCase())))
  return parts.length === 1
    ? `The ${names} you locked doesn’t fit any more, so it was replaced and unlocked.`
    : `The ${names} you locked don’t fit any more, so they were replaced and unlocked.`
}

// ---------------------------------------------------------------------------
// The message

interface Segment {
  kind: 'plain' | 'part' | 'note'
  part?: Part
  text: string
  // For a note: the field to fill in to get rid of it, or that the part's panel is the place to do that
  field?: FieldId
  opensPanel?: boolean
}

export interface Message {
  segments: Segment[]
  // What gets copied: notes are left out
  text: string
  // The opener (when it is on), the context and the ask are all there
  complete: boolean
}

// Parts that can start on a new line inside the first paragraph. The sign-off and the P.S. already have their own.
export type BreakablePart = 'opener' | 'context' | 'ask'
export type LineBreaks = Record<BreakablePart, boolean>

const NO_LINE_BREAKS: LineBreaks = { opener: false, context: false, ask: false }

export function isBreakable(part: Part): part is BreakablePart {
  return part === 'opener' || part === 'context' || part === 'ask'
}

interface ComposeInput {
  name: string
  // The sender's name, under the sign-off
  signature: string
  openerOn: boolean
  signoffOn: boolean
  psOn: boolean
  pools: Pools
  picks: Picks
  // An empty line goes before the part instead of a space. It counts as two characters.
  breaks?: LineBreaks
}

export function greeting(name: string): string {
  const trimmed = withoutTrailingComma(name.replace(/\s+/g, ' '))
  return trimmed ? `Hi ${trimmed},` : 'Hi,'
}

export function textFor(part: Part, pools: Pools, picks: Picks): string | null {
  return pools[part].candidates.find((candidate) => candidate.key === picks[part])?.text ?? null
}

const SIGNOFF_NEEDS_NAME = 'Add your name to get a sign-off.'

// A piece of a block and what goes before it when it is not the first
interface Piece {
  before: string
  segment: Segment
}

export function composeMessage({
  name,
  signature,
  openerOn,
  signoffOn,
  psOn,
  pools,
  picks,
  breaks = NO_LINE_BREAKS,
}: ComposeInput): Message {
  const slot = (part: Part, before = ' '): Piece => {
    const text = textFor(part, pools, picks)
    return {
      before,
      segment:
        text === null
          ? { kind: 'note', part, text: pools[part].note, field: pools[part].field, opensPanel: pools[part].opensPanel }
          : { kind: 'part', part, text },
    }
  }
  const lineBreak = (part: BreakablePart) => (breaks[part] ? '\n\n' : ' ')

  // Paragraphs are separated by an empty line. The sign-off is followed by the name on the next line, and
  // the P.S. comes after the name.
  const senderName = withoutTrailingComma(signature)
  const blocks: Piece[][] = [
    [
      { before: '', segment: { kind: 'plain', text: greeting(name) } },
      ...(openerOn ? [slot('opener', lineBreak('opener'))] : []),
      // Without an opener the greeting stands on its own line: a capital letter after "Hi," reads wrong
      slot('context', openerOn ? lineBreak('context') : '\n\n'),
      slot('ask', lineBreak('ask')),
    ],
    [
      // A closing with no name under it would look unfinished, so it waits for the name
      ...(signoffOn
        ? [
            senderName
              ? slot('signoff', '')
              : {
                  before: '',
                  segment: {
                    kind: 'note' as const,
                    part: 'signoff' as const,
                    text: SIGNOFF_NEEDS_NAME,
                    field: 'signature' as const,
                  },
                },
          ]
        : []),
      ...(senderName ? [{ before: signoffOn ? '\n' : '', segment: { kind: 'plain' as const, text: senderName } }] : []),
    ],
    psOn ? [slot('ps', '')] : [],
  ]

  const segments: Segment[] = []
  const copied: string[] = []
  for (const block of blocks) {
    if (block.length === 0) continue
    if (segments.length > 0) segments.push({ kind: 'plain', text: '\n\n' })
    block.forEach(({ before, segment }, index) => {
      if (index > 0) segments.push({ kind: 'plain', text: before })
      segments.push(segment)
    })
    const real = block.filter(({ segment }) => segment.kind !== 'note')
    if (real.length > 0)
      copied.push(real.map(({ before, segment }, index) => (index > 0 ? before : '') + segment.text).join(''))
  }

  const complete = (['opener', 'context', 'ask'] as const)
    .filter((part) => part !== 'opener' || openerOn)
    .every((part) => textFor(part, pools, picks) !== null)
  return { segments, text: copied.join('\n\n'), complete }
}

// ---------------------------------------------------------------------------
// Shuffling

export interface ShuffleContext {
  selection: Selection
  pools: Pools
  // From limitFor
  limit: number | null
  name: string
  signature: string
  openerOn: boolean
  signoffOn: boolean
  psOn: boolean
  breaks?: LineBreaks
  // What was copied lately, from recentMixes. Shuffling stays away from it.
  recent?: Mix[]
}

export interface ShuffleResult {
  selection: Selection
  changed: boolean
  // Why nothing changed, when it is not obvious
  notice: string | null
}

export const NO_OTHER_LINE = 'There is no other line to pick here.'

// The lines people would recognise a message by. Another sign-off or P.S. is not enough to make it a different one.
export const MIX_PARTS = ['opener', 'context', 'ask'] as const
export type Mix = Pick<Picks, (typeof MIX_PARTS)[number]>

// How close a message is to the closest recent one: nothing or one line in common, more than that, or every line
type Closeness = 'fresh' | 'close' | 'repeat'

function closeness(picks: Picks, { openerOn, recent = [] }: Pick<ShuffleContext, 'openerOn' | 'recent'>): Closeness {
  const parts = MIX_PARTS.filter((part) => picks[part] !== null && (part !== 'opener' || openerOn))
  const shared = Math.max(0, ...recent.map((mix) => parts.filter((part) => mix[part] === picks[part]).length))
  if (shared < 2) return 'fresh'
  return shared === parts.length ? 'repeat' : 'close'
}

// Every line in the message was in one recent message
export function isRepeat(context: ShuffleContext): boolean {
  return closeness(context.selection.picks, context) === 'repeat'
}

// With fewer fresh mixes than this, pressing "Shuffle all" would go round the same few messages, so close ones get a
// chance too
export const ENOUGH_FRESH = 5

// The options that are least like the recent messages. A repeat is only left when there is nothing else.
function awayFromRecent<T>(
  options: T[],
  picksOf: (option: T) => Picks,
  context: ShuffleContext,
  random: Random,
  enoughFresh: number,
): T[] {
  if (!context.recent?.length) return options
  const found: Record<Closeness, T[]> = { fresh: [], close: [], repeat: [] }
  const freshMixes = new Set<string>()
  for (const option of options) {
    const picks = picksOf(option)
    const kind = closeness(picks, context)
    found[kind].push(option)
    if (kind === 'fresh') freshMixes.add(JSON.stringify(MIX_PARTS.map((part) => picks[part])))
  }
  const { fresh, close, repeat } = found
  if (fresh.length === 0) return close.length > 0 ? close : repeat
  if (close.length === 0 || freshMixes.size >= enoughFresh) return fresh
  return random() * enoughFresh < freshMixes.size ? fresh : close
}

const MAX_ENUMERATED = 5000
const MAX_SAMPLED = 5000
// Of those that pass: plenty to find one that is not like the recent messages
const ENOUGH_SAMPLED = 500

// The combinations (one candidate per list) that pass `accept`, or a random sample of them when there are too many
function combinations<T>(lists: T[][], accept: (combination: T[]) => boolean, random: Random): T[][] {
  if (lists.length === 0 || lists.some((list) => list.length === 0)) return []

  const total = lists.reduce((product, list) => product * list.length, 1)
  if (total > MAX_ENUMERATED) {
    const sample: T[][] = []
    for (let attempt = 0; attempt < MAX_SAMPLED && sample.length < ENOUGH_SAMPLED; attempt += 1) {
      const combination = lists.map((list) => randomItem(list, random))
      if (accept(combination)) sample.push(combination)
    }
    return sample
  }

  const accepted: T[][] = []
  const walk = (index: number, chosen: T[]) => {
    if (index === lists.length) {
      if (accept(chosen)) accepted.push(chosen)
      return
    }
    for (const item of lists[index]) walk(index + 1, [...chosen, item])
  }
  walk(0, [])
  return accepted
}

export function messageFor(context: ShuffleContext, picks: Picks): Message {
  return composeMessage({
    name: context.name,
    signature: context.signature,
    openerOn: context.openerOn,
    signoffOn: context.signoffOn,
    psOn: context.psOn,
    pools: context.pools,
    picks,
    breaks: context.breaks,
  })
}

export function messageLength(context: ShuffleContext, picks: Picks): number {
  return countCharacters(messageFor(context, picks).text)
}

// Picks another line for each of `targets`: never the line shown now when there is another one, and in a
// connection request never a line that pushes the whole message over the limit when a shorter one exists.
// When nothing like that exists the current lines stay. It stays away from the recent
// messages: as far as it can with `once`, for a pick that is not one of many in a row.
export function shuffle(
  targets: Part[],
  context: ShuffleContext,
  random: Random = Math.random,
  { once = false } = {},
): ShuffleResult {
  const { selection, pools, limit } = context
  const parts = targets.filter((part) => randomCandidates(pools[part]).length > 0)
  const unchanged = (notice: string | null): ShuffleResult => ({ selection, changed: false, notice })
  // A line that has to be chosen stays when there is nothing to take its place
  if (parts.length === 0) return unchanged(targets.some((part) => selection.picks[part]) ? NO_OTHER_LINE : null)

  const withPicks = (combination: Candidate[]): Picks => {
    const picks = { ...selection.picks }
    parts.forEach((part, index) => {
      picks[part] = combination[index].key
    })
    return picks
  }
  const fits = (combination: Candidate[]) => limit === null || messageLength(context, withPicks(combination)) <= limit

  // First choice: something different in every part
  const different = parts.map((part) => {
    const candidates = randomCandidates(pools[part])
    return candidates.length === 1 ? candidates : candidates.filter((c) => c.key !== selection.picks[part])
  })
  const best = (found: Candidate[][]) => awayFromRecent(found, withPicks, context, random, once ? 1 : ENOUGH_FRESH)
  // The best ones are all as close as each other
  const closenessOf = (found: Candidate[][]) => closeness(withPicks(found[0]), context)
  let options = best(combinations(different, fits, random))

  // Second choice, only when the limit rules that out or it comes too close to a recent message: change fewer parts
  const now = options.length > 0 ? closenessOf(options) : null
  if (now === null ? limit !== null : now === 'repeat' || (once && now === 'close')) {
    // The line shown now can stay, even one that a random pick would not take
    const all = parts.map((part) =>
      pools[part].candidates.filter((c) => !c.onlyWhenChosen || c.key === selection.picks[part]),
    )
    const sameAsNow = (candidate: Candidate[]) => candidate.every((c, index) => c.key === selection.picks[parts[index]])
    const accept = (candidate: Candidate[]) => !sameAsNow(candidate) && fits(candidate)
    const others = best(combinations(all, accept, random))
    if (others.length > 0 && closenessOf(others) !== now) options = others
  }

  if (options.length === 0) {
    return unchanged(limit === null ? NO_OTHER_LINE : nothingFits(limit))
  }

  const picks = withPicks(randomItem(options, random))
  const changed = parts.some((part) => picks[part] !== selection.picks[part])
  return {
    selection: { picks, locks: selection.locks },
    changed,
    notice: changed ? null : NO_OTHER_LINE,
  }
}

// Lines that were just picked for `parts` without looking at the recent messages: other ones if they came out close
export function moveAwayFromRecent(parts: Part[], context: ShuffleContext, random: Random = Math.random): Selection {
  if (closeness(context.selection.picks, context) === 'fresh') return context.selection
  return shuffle(parts, context, random, { once: true }).selection
}

// The parts "Shuffle all" is allowed to touch
export function unlockedParts(selection: Selection, switches: Switches): Part[] {
  return visibleParts(switches).filter((part) => !selection.locks[part])
}
