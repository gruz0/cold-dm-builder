import { describe, expect, it } from 'vitest'
import readme from '../README.md?raw'
import { FORMATS, type Line, PLACEHOLDER_FIELDS, PURPOSES, RELATIONSHIPS, SIGNOFFS } from './content'
import {
  buildPools,
  EMPTY_SELECTION,
  type Mix,
  messageLength,
  placeholdersIn,
  type Random,
  REQUEST_LIMIT,
  reconcile,
  type Settings,
  type ShuffleContext,
} from './lib/builder'
import { exampleFields } from './lib/example'
import { nextPerson } from './lib/next-person'
import { DEFAULT_PROFILE } from './lib/storage'

const FILLED = {
  role: 'AI engineer',
  companyType: 'an early-stage startup',
  company: 'Acme',
  service: 'fix billing',
  signature: 'Alex',
  target: 'someone on the payments team at Acme',
  reason: 'how they handle merchant onboarding',
  topic: 'how your team handles onboarding',
  project: 'the billing redesign',
  highlight: 'how we handled the launch',
}

function allLines(): { where: string; line: Line }[] {
  return PURPOSES.flatMap((purpose) => [
    ...purpose.openers.new.map((line) => ({ where: `${purpose.id} opener (never talked)`, line })),
    ...purpose.openers.known.map((line) => ({ where: `${purpose.id} opener (talked before)`, line })),
    ...purpose.context.map((line) => ({ where: `${purpose.id} context`, line })),
    ...purpose.ask.map((line) => ({ where: `${purpose.id} ask`, line })),
  ])
}

describe('the lines', () => {
  it('has lines for all nine purposes', () => {
    expect(PURPOSES.map((purpose) => purpose.id)).toEqual([
      'role',
      'hiring',
      'reconnect',
      'services',
      'followup',
      'connected',
      'intro',
      'thanks',
      'recommend',
    ])
  })

  it.each(allLines().map(({ where, line }) => [where, line.text] as const))('%s: "%s" is one sentence', (_, text) => {
    const plain = text.replace(/\{[^}]*\}/g, 'x')
    // One full stop or question mark, at the very end. "No agenda, I..." has none inside.
    expect(plain.match(/[.!?]/g)).toHaveLength(1)
    expect(plain).toMatch(/[.?]$/)
  })

  it('say "(optional)" on exactly the details a message can be made without', () => {
    for (const purpose of PURPOSES) {
      for (const field of purpose.fields) {
        const pools = buildPools({
          purpose,
          relationship: 'new',
          requestFrom: 'unsure',
          format: 'dm',
          fields: { ...FILLED, [field.id]: '' },
          articleOverride: null,
          openerOn: true,
          psOn: false,
          psLines: [],
          signoffOn: true,
          signoffLines: [],
          ownLines: [],
          hiddenLines: [],
        })
        const works = [pools.opener, pools.context, pools.ask].every(({ candidates }) => candidates.length > 0)
        expect(field.label.endsWith('(optional)'), `${purpose.id}: ${field.label}`).toBe(works)
      }
    }
  })

  it('uses only placeholders the builder can fill', () => {
    for (const { where, line } of allLines()) {
      for (const name of placeholdersIn(line.text)) {
        expect(Object.keys(PLACEHOLDER_FIELDS), `${where}: {${name}}`).toContain(name)
      }
    }
  })

  it('follows the writing rules: no exclamation marks, emoji or arrows, nothing stiff', () => {
    for (const { where, line } of allLines()) {
      expect(line.text, where).not.toMatch(/!/)
      expect(line.text, where).not.toMatch(/\p{Extended_Pictographic}|[→←↑↓⇒➜]|->/u)
      expect(line.text, where).not.toMatch(/hope this message finds you|reaching out because|synergy/i)
    }
  })

  it('does not say when you talked in the thanks for a call, because the app does not know', () => {
    for (const { where, line } of allLines().filter(({ where }) => where.startsWith('thanks '))) {
      expect(line.text, where).not.toMatch(/\b(today|yesterday|this morning|earlier|last week)\b/i)
    }
  })

  it('does not say how long ago you worked together, or who worked for whom, when asking for a recommendation', () => {
    for (const { where, line } of allLines().filter(({ where }) => where.startsWith('recommend '))) {
      expect(line.text, where).not.toMatch(/\b(while|ago|ages|years?|recently|last)\b/i)
      expect(line.text, where).not.toMatch(/\b(manager|boss|report|client|colleague|team)\b/i)
    }
  })

  it('asks for the recommendation in every ask, because no context line does', () => {
    const recommend = PURPOSES.find(({ id }) => id === 'recommend')
    for (const { text } of recommend?.ask ?? []) expect(text).toMatch(/recommendation.*\?$/)
    for (const { text } of recommend?.context ?? []) expect(text).not.toMatch(/recommendation/)
  })

  it('says who sent the connection request only in lines that are marked, and only where it is asked', () => {
    for (const purpose of PURPOSES) {
      const lines = [...purpose.openers.new, ...purpose.openers.known, ...purpose.context, ...purpose.ask]
      if (!purpose.asksRequestFrom) {
        for (const line of lines) expect(line.requestFrom, line.text).toBeUndefined()
        continue
      }
      for (const { text, requestFrom } of lines) {
        if (/invite|you sent/i.test(text)) expect(requestFrom, text).toBe('them')
        if (/accepting|saying yes|I sent/i.test(text)) expect(requestFrom, text).toBe('me')
      }
    }
  })

  it('keeps time words out of the "never talked" openers', () => {
    for (const purpose of PURPOSES) {
      for (const line of purpose.openers.new) {
        expect(line.text, `${purpose.id}: ${line.text}`).not.toMatch(/while|ago|long time/i)
      }
    }
  })

  it('keeps "we have not spoken" out of the "talked before" openers', () => {
    for (const purpose of PURPOSES) {
      for (const line of purpose.openers.known) {
        expect(line.text, `${purpose.id}: ${line.text}`).not.toMatch(/never|haven't met|cold message|connected/i)
      }
    }
  })

  it('marks every opener that says "connected" as DM only', () => {
    for (const purpose of PURPOSES) {
      for (const line of [...purpose.openers.new, ...purpose.openers.known]) {
        if (/connected/i.test(line.text)) expect(line.dmOnly, line.text).toBe(true)
      }
    }
  })

  it('has no line twice in the same list', () => {
    for (const purpose of PURPOSES) {
      for (const list of [purpose.openers.new, purpose.openers.known, purpose.context, purpose.ask]) {
        const texts = list.map((line) => line.text)
        expect(new Set(texts).size, purpose.id).toBe(texts.length)
      }
    }
  })

  it('asks for every field its lines use, and for the sign-off last', () => {
    for (const purpose of PURPOSES) {
      const asked = purpose.fields.map((field) => field.id)
      expect(asked.at(-1), purpose.id).toBe('signature')
      const lines = [...purpose.openers.new, ...purpose.openers.known, ...purpose.context, ...purpose.ask]
      for (const line of lines) {
        for (const name of placeholdersIn(line.text)) {
          expect(asked, `${purpose.id}: ${line.text}`).toContain(PLACEHOLDER_FIELDS[name])
        }
      }
    }
  })

  it('leaves no part empty for any purpose, relationship and format once the fields are filled in', () => {
    for (const purpose of PURPOSES) {
      for (const { value: relationship } of RELATIONSHIPS) {
        for (const { value: format } of FORMATS) {
          const settings: Settings = {
            purpose,
            relationship,
            requestFrom: 'unsure',
            format,
            fields: FILLED,
            articleOverride: null,
            psOn: false,
            psLines: [],
            openerOn: true,
            signoffOn: false,
            signoffLines: [],
            ownLines: [],
            hiddenLines: [],
          }
          const pools = buildPools(settings)
          for (const part of ['opener', 'context', 'ask'] as const) {
            expect(
              pools[part].candidates.length,
              `${purpose.id} / ${relationship} / ${format} / ${part}`,
            ).toBeGreaterThan(0)
          }
        }
      }
    }
  })
})

describe('a connection request without Premium', () => {
  // Enough for shuffling, and a list of several people, to give different messages
  const MIN_MIXES = 30
  const allowed = PURPOSES.filter((purpose) => purpose.format !== 'dm').flatMap((purpose) =>
    RELATIONSHIPS.filter(({ value }) => !purpose.relationship || purpose.relationship === value).map(
      ({ value }) => [purpose.id, value, purpose] as const,
    ),
  )

  it.each(allowed)(
    'has enough mixes that fit for %s / %s, with an opener and a sign-off',
    (_, relationship, purpose) => {
      const fields = exampleFields(purpose)
      const on = { openerOn: true, signoffOn: true, psOn: false }
      const pools = buildPools({
        purpose,
        relationship,
        requestFrom: 'unsure',
        format: 'request',
        fields,
        articleOverride: null,
        psLines: [],
        signoffLines: [],
        ownLines: [],
        hiddenLines: [],
        ...on,
      })
      const context: ShuffleContext = {
        ...on,
        selection: EMPTY_SELECTION,
        pools,
        limit: REQUEST_LIMIT,
        name: 'Sarah',
        signature: fields.signature,
        breaks: DEFAULT_PROFILE.lineBreaks,
      }
      const keys = (part: 'opener' | 'context' | 'ask') => pools[part].candidates.map(({ key }) => key)
      const mixes = keys('opener').flatMap((opener) =>
        keys('context').flatMap((context) => keys('ask').map((ask) => ({ opener, context, ask }))),
      )
      const fitting = mixes.filter(
        (mix) => messageLength(context, { ...mix, signoff: 'Best,', ps: null }) <= REQUEST_LIMIT,
      )
      expect(fitting.length).toBeGreaterThanOrEqual(MIN_MIXES)
    },
  )
})

describe('ten messages in a row with "Next person"', () => {
  const none = { psLines: [], signoffLines: [], ownLines: [], hiddenLines: [] }
  const on = { openerOn: true, signoffOn: true, psOn: false }
  // The same "random" numbers on every run
  const seeded = (seed: number): Random => {
    let value = seed
    return () => {
      value = (value * 16807) % 2147483647
      return value / 2147483647
    }
  }
  const cases = PURPOSES.flatMap((purpose) =>
    RELATIONSHIPS.filter(({ value }) => !purpose.relationship || purpose.relationship === value).flatMap(
      ({ value: relationship }) =>
        FORMATS.filter(({ value }) => !purpose.format || purpose.format === value).map(
          ({ value: format }) => [purpose.label, relationship, format, purpose] as const,
        ),
    ),
  )

  it.each(cases)('are all different for %s / %s / %s', (_, relationship, format, purpose) => {
    const fields = exampleFields(purpose)
    const pools = buildPools({
      purpose,
      relationship,
      requestFrom: 'unsure',
      format,
      fields,
      articleOverride: null,
      ...none,
      ...on,
    })
    for (let seed = 1; seed <= 5; seed += 1) {
      const random = seeded(seed)
      const recent: Mix[] = []
      const context = {
        ...on,
        pools,
        limit: format === 'request' ? REQUEST_LIMIT : null,
        name: 'Sarah',
        signature: fields.signature,
        breaks: DEFAULT_PROFILE.lineBreaks,
        recent,
      }
      let selection = nextPerson({ ...context, selection: reconcile(EMPTY_SELECTION, pools, random) }, random).selection
      for (let index = 0; index < 10; index += 1) {
        const { opener, context: line, ask } = selection.picks
        recent.push({ opener, context: line, ask })
        selection = nextPerson({ ...context, selection }, random).selection
      }
      expect(new Set(recent.map((mix) => JSON.stringify(mix))).size).toBe(10)
    }
  })
})

describe('the README', () => {
  it('has the right number of messages for each purpose, and in total', () => {
    let total = 0
    for (const purpose of PURPOSES) {
      const counts = RELATIONSHIPS.map(({ value: relationship }) => {
        if (purpose.relationship && purpose.relationship !== relationship) return '–'
        const usable = (lines: Line[]) => lines.filter((line) => !line.only || line.only === relationship)
        // Lines for when they sent the request never meet lines for when you did
        const count = purpose.openers[relationship]
          .flatMap((opener) => usable(purpose.context).map((context) => [opener, context]))
          .flatMap((lines) => usable(purpose.ask).map((ask) => [...lines, ask]))
          .filter((lines) => new Set(lines.flatMap((line) => line.requestFrom ?? [])).size < 2).length
        total += count
        return count.toLocaleString('en-US')
      })
      expect(readme).toContain(`| ${purpose.label} | ${counts.join(' | ')} |`)
    }
    expect(readme).toContain(`**${total.toLocaleString('en-US')} different direct messages**`)
  })
})

describe('the sign-offs', () => {
  it('are short closings that end in a comma, with no repeats', () => {
    expect(SIGNOFFS.length).toBeGreaterThan(1)
    for (const signoff of SIGNOFFS) expect(signoff).toMatch(/^[^\n,]+,$/)
    expect(new Set(SIGNOFFS).size).toBe(SIGNOFFS.length)
  })
})
