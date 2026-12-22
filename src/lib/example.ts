import {
  EMPTY_MESSAGE_FIELDS,
  type Fields,
  fieldNoteName,
  PLACEHOLDER_FIELDS,
  PURPOSES,
  type Purpose,
  type PurposeId,
  type Relationship,
  type RequestFrom,
  type RequestSender,
} from '../content'
import {
  buildPools,
  EMPTY_SELECTION,
  effectiveFormat,
  effectiveRelationship,
  join,
  limitFor,
  messageFor,
  type Picks,
  placeholdersIn,
  type Random,
  reconcile,
  type Selection,
  type ShuffleContext,
} from './builder'
import type { Profile } from './storage'

// Messages to show someone who has not filled anything in. They are made from the built-in lines only.

// Built-in lines, exactly as they are in content.ts
export interface ExampleLines {
  relationship: Relationship
  // For a purpose that asks who sent the request, when a line depends on it
  requestFrom?: RequestSender
  opener: string
  context: string
  ask: string
}

export interface Example {
  purpose: Purpose
  relationship: Relationship
  requestFrom?: RequestSender
  // The made-up recipient
  name: string
  picks: Picks
  text: string
}

const FIRST_NAME = 'Sarah'
const NAMES = [FIRST_NAME, 'Omar', 'Priya', 'Daniel', 'Lena', 'Kenji', 'Aisha', 'Lucas', 'Nadia', 'Tom']

// Made-up details: the ones shown as placeholders in the form
export function exampleFields(purpose: Purpose): Fields {
  const fields: Fields = { role: '', companyType: '', company: '', service: '', signature: '', ...EMPTY_MESSAGE_FIELDS }
  for (const field of purpose.fields) fields[field.id] = field.placeholder
  return fields
}

function exampleContext(
  purpose: Purpose,
  relationship: Relationship,
  requestFrom: RequestFrom,
  name: string,
): ShuffleContext {
  const fields = exampleFields(purpose)
  const switches = { openerOn: true, signoffOn: true, psOn: false }
  const format = effectiveFormat(purpose, 'dm')
  const pools = buildPools({
    purpose,
    relationship,
    requestFrom,
    format,
    fields,
    articleOverride: null,
    psLines: [],
    signoffLines: [],
    ownLines: [],
    hiddenLines: [],
    ...switches,
  })
  return {
    ...switches,
    selection: EMPTY_SELECTION,
    pools,
    limit: limitFor(format, false),
    name,
    signature: fields.signature,
    breaks: { opener: true, context: true, ask: true },
  }
}

function exampleWith(
  purpose: Purpose,
  relationship: Relationship,
  name: string,
  pick: (context: ShuffleContext) => Picks,
  requestFrom?: RequestSender,
): Example {
  const context = exampleContext(purpose, relationship, requestFrom ?? 'unsure', name)
  const picks = pick(context)
  const text = messageFor(context, picks).text
  return { purpose, relationship, ...(requestFrom ? { requestFrom } : {}), name, picks, text }
}

// An example of chosen lines. Always for the same name, because these are also in the HTML, which the app replaces.
export function makeExample(
  purposeId: PurposeId,
  { relationship, requestFrom, opener, context, ask }: ExampleLines,
): Example {
  const purpose = PURPOSES.find((candidate) => candidate.id === purposeId) ?? PURPOSES[0]
  const picks: Picks = { opener, context, ask, signoff: 'Best,', ps: null }
  return exampleWith(purpose, relationship, FIRST_NAME, () => picks, requestFrom)
}

// What the home page starts with
export const FIRST_EXAMPLE = makeExample('role', {
  relationship: 'new',
  opener: "this is a cold message, but at least it's a short one.",
  context: "I'm looking for {a:role} role at {company_type}.",
  ask: "Do you know anyone who's hiring for that right now?",
})

function randomItem<T>(items: T[], random: Random): T {
  return items[Math.floor(random() * items.length)]
}

// Always for another purpose and another person than the one shown now, so every click shows something new
export function shuffleExample(current: Example, random: Random = Math.random): Example {
  const purpose = randomItem(
    PURPOSES.filter(({ id }) => id !== current.purpose.id),
    random,
  )
  const relationship = effectiveRelationship(purpose, randomItem<Relationship>(['new', 'known'], random))
  const name = randomItem(
    NAMES.filter((candidate) => candidate !== current.name),
    random,
  )
  return exampleWith(purpose, relationship, name, ({ selection, pools }) => reconcile(selection, pools, random).picks)
}

// "Use this one" answers the purpose and "talked before", as if they had been clicked. A purpose for one
// relationship leaves the saved choice alone for the others. Lines that fit whoever sent the request do not say who did,
// so an earlier answer about someone else does not stay.
export function applyExample(profile: Profile, { purpose, relationship, requestFrom }: Example): Profile {
  return {
    ...profile,
    purposeId: purpose.id,
    relationship: purpose.relationship ? profile.relationship : relationship,
    requestFrom: purpose.asksRequestFrom ? (requestFrom ?? 'unsure') : profile.requestFrom,
  }
}

// Whether the answers are still the example's, or they went back and chose something else
export function matchesExample(profile: Profile, { purpose, relationship, requestFrom }: Example): boolean {
  return (
    profile.purposeId === purpose.id &&
    effectiveRelationship(purpose, profile.relationship) === relationship &&
    (!requestFrom || profile.requestFrom === requestFrom)
  )
}

// The details its lines cannot do without, as a list to read, or '' when every line works without any
export function neededDetails({ purpose, picks }: Example): string {
  const names = Object.values(picks).flatMap((line) => placeholdersIn(line ?? ''))
  return join([...new Set(names.map((name) => fieldNoteName(PLACEHOLDER_FIELDS[name], purpose)))])
}

// Puts the example's lines in the message. It has to wait until the details are filled in: a line whose details are
// still missing is not allowed, so it would be replaced by another one. The P.S. is their own.
export function pickExample(selection: Selection, { picks }: Example): Selection {
  return { ...selection, picks: { ...picks, ps: selection.picks.ps } }
}

// Asking for this message brings back the lines in it that were hidden, or it would turn into another message
export function showExampleLines(hiddenLines: string[], { picks }: Example): string[] {
  return hiddenLines.filter((text) => !Object.values(picks).includes(text))
}
