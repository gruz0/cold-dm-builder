import {
  EMPTY_MESSAGE_FIELDS,
  type Fields,
  PURPOSES,
  type Purpose,
  type PurposeId,
  type Relationship,
} from '../content'
import {
  buildPools,
  EMPTY_SELECTION,
  effectiveFormat,
  effectiveRelationship,
  messageFor,
  type Picks,
  type Random,
  reconcile,
  type ShuffleContext,
} from './builder'

// Messages to show someone who has not filled anything in. They are made from the built-in lines only.

// Built-in lines, exactly as they are in content.ts
export interface ExampleLines {
  relationship: Relationship
  opener: string
  context: string
  ask: string
}

export interface Example {
  purpose: Purpose
  relationship: Relationship
  text: string
}

// The details are the ones shown as placeholders in the form
function exampleContext(purpose: Purpose, relationship: Relationship): ShuffleContext {
  const fields: Fields = { role: '', companyType: '', company: '', service: '', signature: '', ...EMPTY_MESSAGE_FIELDS }
  for (const field of purpose.fields) fields[field.id] = field.placeholder
  const switches = { openerOn: true, signoffOn: true, psOn: false }
  const format = effectiveFormat(purpose, 'dm')
  const pools = buildPools({
    purpose,
    relationship,
    format,
    fields,
    articleOverride: null,
    psLines: [],
    signoffLines: [],
    ownLines: [],
    ...switches,
  })
  return {
    ...switches,
    selection: EMPTY_SELECTION,
    pools,
    format,
    name: 'Sarah',
    signature: fields.signature,
    breaks: { opener: true, context: true, ask: true },
  }
}

function exampleWith(purpose: Purpose, relationship: Relationship, pick: (context: ShuffleContext) => Picks): Example {
  const context = exampleContext(purpose, relationship)
  return { purpose, relationship, text: messageFor(context, pick(context)).text }
}

// An example of chosen lines, as it would be copied
export function makeExample(purposeId: PurposeId, { relationship, opener, context, ask }: ExampleLines): Example {
  const purpose = PURPOSES.find((candidate) => candidate.id === purposeId) ?? PURPOSES[0]
  return exampleWith(purpose, relationship, () => ({ opener, context, ask, signoff: 'Best,', ps: null }))
}

// What the home page starts with. Always the same one, because it is also in the HTML, which the app replaces.
export const FIRST_EXAMPLE = makeExample('role', {
  relationship: 'new',
  opener: "this is a cold message, but at least it's a short one.",
  context: "I'm looking for {a:role} role at {company_type}.",
  ask: "Do you know anyone who's hiring for that right now?",
})

function randomItem<T>(items: T[], random: Random): T {
  return items[Math.floor(random() * items.length)]
}

// Always for another purpose than the one shown now, so every click shows something new the builder can do
export function shuffleExample(current: Example, random: Random = Math.random): Example {
  const purpose = randomItem(
    PURPOSES.filter(({ id }) => id !== current.purpose.id),
    random,
  )
  const relationship = effectiveRelationship(purpose, randomItem<Relationship>(['new', 'known'], random))
  return exampleWith(purpose, relationship, ({ selection, pools }) => reconcile(selection, pools, random).picks)
}
