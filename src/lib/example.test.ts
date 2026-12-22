import { describe, expect, it } from 'vitest'
import { EMPTY_MESSAGE_FIELDS, type Fields, PURPOSES } from '../content'
import { PAGES, pageExamples, REQUEST_PAGE } from '../pages'
import { buildPools, EMPTY_SELECTION, effectiveFormat, reconcile } from './builder'
import {
  applyExample,
  type Example,
  FIRST_EXAMPLE,
  matchesExample,
  neededDetails,
  pickExample,
  showExampleLines,
  shuffleExample,
} from './example'
import { DEFAULT_PROFILE, type Profile } from './storage'

// The same numbers on every run
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

function shuffled(times: number): Example[] {
  const random = seeded(1)
  const examples: Example[] = []
  let current = FIRST_EXAMPLE
  for (let i = 0; i < times; i += 1) {
    current = shuffleExample(current, random)
    examples.push(current)
  }
  return examples
}

describe('the example on the home page', () => {
  it('starts with a whole message', () => {
    expect(FIRST_EXAMPLE.text).toBe(
      "Hi Sarah,\n\nthis is a cold message, but at least it's a short one.\n\nI'm looking for a founding engineer role at an early-stage startup.\n\nDo you know anyone who's hiring for that right now?\n\nBest,\nAlex",
    )
  })

  it('goes to another purpose with every shuffle, and gets to all of them', () => {
    const ids = [FIRST_EXAMPLE, ...shuffled(200)].map(({ purpose }) => purpose.id)
    for (let i = 1; i < ids.length; i += 1) expect(ids[i]).not.toBe(ids[i - 1])
    expect(new Set(ids).size).toBe(PURPOSES.length)
  })

  it('is always a whole message, with a relationship the purpose has', () => {
    for (const { purpose, relationship, name, text } of shuffled(500)) {
      if (purpose.relationship) expect(relationship).toBe(purpose.relationship)
      expect(text).not.toMatch(/[{}]/)
      // Greeting, opener, context, ask, sign-off with the name
      expect(text.split('\n\n'), text).toHaveLength(5)
      expect(text.startsWith(`Hi ${name},\n\n`)).toBe(true)
      expect(text).toMatch(/,\nAlex$/)
    }
  })

  it('is for someone else with every shuffle', () => {
    const names = [FIRST_EXAMPLE, ...shuffled(200)].map(({ name }) => name)
    for (let i = 1; i < names.length; i += 1) expect(names[i]).not.toBe(names[i - 1])
  })
})

describe('using an example', () => {
  const EVERY_FIELD: Fields = {
    role: 'designer',
    companyType: 'a bank',
    company: 'Initech',
    service: 'fix old websites',
    signature: 'Kim',
    target: 'someone at Initech',
    reason: 'their hiring',
    topic: 'their hiring plans',
    project: 'the old website',
    highlight: 'the launch',
  }

  function poolsWith(profile: Profile, fields: Fields) {
    const purpose = PURPOSES.find(({ id }) => id === profile.purposeId) ?? PURPOSES[0]
    const format = effectiveFormat(purpose, profile.format)
    return buildPools({
      ...profile,
      purpose,
      format,
      fields,
      psLines: [],
      signoffLines: [],
      ownLines: [],
      hiddenLines: [],
    })
  }

  const examples = [FIRST_EXAMPLE, ...shuffled(300), ...PAGES.flatMap(pageExamples)]

  it('answers the purpose and "talked before", and keeps every line once the details are there', () => {
    for (const example of examples) {
      const profile = applyExample(DEFAULT_PROFILE, example)
      expect(matchesExample(profile, example)).toBe(true)
      const selection = pickExample(EMPTY_SELECTION, example)
      expect(reconcile(selection, poolsWith(profile, EVERY_FIELD))).toEqual(selection)
    }
  })

  it('keeps every line of the ones on the page for connection requests', () => {
    for (const example of pageExamples(REQUEST_PAGE)) {
      const profile = applyExample({ ...DEFAULT_PROFILE, format: 'request' }, example)
      const selection = pickExample(EMPTY_SELECTION, example)
      expect(reconcile(selection, poolsWith(profile, EVERY_FIELD))).toEqual(selection)
    }
  })

  it('replaces only the line whose detail was left empty', () => {
    const fields = { ...DEFAULT_PROFILE.fields, ...EMPTY_MESSAGE_FIELDS, role: 'designer' }
    const { picks } = reconcile(pickExample(EMPTY_SELECTION, FIRST_EXAMPLE), poolsWith(DEFAULT_PROFILE, fields))
    expect(picks.context).not.toBe(FIRST_EXAMPLE.picks.context)
    expect(picks.context).toContain('{a:role}')
    expect({ ...picks, context: null }).toEqual({ ...FIRST_EXAMPLE.picks, context: null })
  })

  it('leaves the saved "talked before" alone for a purpose that has no choice', () => {
    const page = PAGES.find(({ purposeId }) => purposeId === 'reconnect') ?? PAGES[0]
    const [example] = pageExamples(page)
    const profile = applyExample(DEFAULT_PROFILE, example)
    expect(profile.relationship).toBe('new')
    expect(matchesExample(profile, example)).toBe(true)
  })

  it('answers who sent the request, and stops matching when that changes', () => {
    const page = PAGES.find(({ purposeId }) => purposeId === 'connected') ?? PAGES[0]
    const [mine, theirs] = pageExamples(page)
    expect([mine.requestFrom, theirs.requestFrom]).toEqual(['me', 'them'])
    const profile = applyExample(DEFAULT_PROFILE, mine)
    expect(profile.requestFrom).toBe('me')
    expect(matchesExample({ ...profile, requestFrom: 'them' }, mine)).toBe(false)
    // Another purpose does not ask, so the saved answer stays
    expect(applyExample(profile, FIRST_EXAMPLE).requestFrom).toBe('me')
  })

  it('no longer matches after another purpose or relationship is chosen', () => {
    const profile = applyExample(DEFAULT_PROFILE, FIRST_EXAMPLE)
    expect(matchesExample({ ...profile, relationship: 'known' }, FIRST_EXAMPLE)).toBe(false)
    expect(matchesExample({ ...profile, purposeId: 'hiring' }, FIRST_EXAMPLE)).toBe(false)
  })

  it('keeps their own P.S. and the locks', () => {
    const selection = { ...EMPTY_SELECTION, picks: { ...EMPTY_SELECTION.picks, ps: 'ps-1' } }
    const next = pickExample(selection, FIRST_EXAMPLE)
    expect(next.picks.ps).toBe('ps-1')
    expect(next.locks).toEqual(selection.locks)
  })
})

describe('neededDetails', () => {
  const examplesOf = (purposeId: string) =>
    pageExamples(PAGES.find((page) => page.purposeId === purposeId) as (typeof PAGES)[number])

  it('names only the details that the lines of the example use', () => {
    expect(neededDetails(FIRST_EXAMPLE)).toBe('your role and the kind of company')
    const [withDetails, without] = examplesOf('recommend')
    expect(neededDetails(withDetails)).toBe('what you worked on together and what they could mention')
    expect(neededDetails(without)).toBe('')
  })

  it('names nothing for a purpose that only asks for your name', () => {
    for (const example of examplesOf('reconnect')) expect(neededDetails(example)).toBe('')
  })
})

describe('showExampleLines', () => {
  it('brings back only the hidden lines that the example uses', () => {
    const { opener, signoff } = FIRST_EXAMPLE.picks
    const hidden = [opener as string, 'long time no talk.', signoff as string]
    expect(showExampleLines(hidden, FIRST_EXAMPLE)).toEqual(['long time no talk.'])
  })
})
