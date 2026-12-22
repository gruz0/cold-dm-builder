import { describe, expect, it } from 'vitest'
import type { OwnLine } from './builder'
import { applyReset, describeReset, NO_RESET, RESET_ITEMS, type ResetChoice, resetCounts, type Saved } from './reset'
import { DEFAULT_PROFILE } from './storage'

const own: OwnLine = { id: 'o1', purposeId: 'role', part: 'opener', relationship: 'new', text: 'hello there.' }

const saved: Saved = {
  profile: {
    ...DEFAULT_PROFILE,
    fields: {
      role: 'designer',
      hiringRole: 'MBA intern',
      companyType: 'a studio',
      company: 'Acme',
      service: 'fix billing',
      signature: 'Alex',
    },
    articleOverride: { word: 'ux', article: 'a' },
    hiringArticleOverride: { word: 'mba', article: 'an' },
    purposeId: 'hiring',
    relationship: 'known',
    requestFrom: 'me',
    format: 'request',
    premium: true,
    openerOn: false,
    signoffOn: false,
    psOn: true,
    lineBreaks: { opener: true, context: true, ask: true },
    setupDone: true,
  },
  psLines: [{ id: 'p1', text: 'I like cats.' }],
  signoffLines: [{ id: 's1', text: 'Warmly,' }],
  ownLines: [own],
  hiddenLines: ['long time no talk.', 'Cheers,'],
  sentMessages: [
    {
      id: 'm1',
      date: '2026-12-22',
      purposeId: 'hiring',
      relationship: 'known',
      format: 'dm',
      lines: { ask: 'Should I send you the details?' },
      replied: true,
    },
  ],
}

const only = (...items: (keyof ResetChoice)[]): ResetChoice => ({
  ...NO_RESET,
  ...Object.fromEntries(items.map((item) => [item, true])),
})

describe('applyReset', () => {
  it('changes nothing when nothing is chosen', () => {
    expect(applyReset(saved, NO_RESET)).toEqual(saved)
  })

  it('deletes only the lines that were chosen', () => {
    expect(applyReset(saved, only('ownLines'))).toEqual({ ...saved, ownLines: [] })
    expect(applyReset(saved, only('signoffLines'))).toEqual({ ...saved, signoffLines: [] })
    expect(applyReset(saved, only('psLines'))).toEqual({ ...saved, psLines: [] })
    expect(applyReset(saved, only('hiddenLines'))).toEqual({ ...saved, hiddenLines: [] })
    expect(applyReset(saved, only('sentMessages'))).toEqual({ ...saved, sentMessages: [] })
  })

  it('deletes only the name, leaving the other details', () => {
    const next = applyReset(saved, only('name'))
    expect(next.profile.fields).toEqual({ ...saved.profile.fields, signature: '' })
    expect(next.profile.articleOverride).toEqual(saved.profile.articleOverride)
    expect(next.profile.setupDone).toBe(true)
  })

  it('deletes both roles, company, kind of company and service with the a/an choice, but not the name', () => {
    const next = applyReset(saved, only('details'))
    expect(next.profile.fields).toEqual({ ...DEFAULT_PROFILE.fields, signature: 'Alex' })
    expect(next.profile.articleOverride).toBeNull()
    expect(next.profile.hiringArticleOverride).toBeNull()
  })

  it('puts the choices back and asks the first questions again, keeping details and lines', () => {
    const next = applyReset(saved, only('choices'))
    expect(next.profile).toEqual({
      ...DEFAULT_PROFILE,
      fields: saved.profile.fields,
      articleOverride: saved.profile.articleOverride,
      hiringArticleOverride: saved.profile.hiringArticleOverride,
    })
    expect(next.profile.setupDone).toBe(false)
    expect(next.ownLines).toEqual(saved.ownLines)
    expect(next.hiddenLines).toEqual(saved.hiddenLines)
  })

  it('leaves nothing behind when everything is chosen', () => {
    const everything = Object.fromEntries(RESET_ITEMS.map((item) => [item, true])) as ResetChoice
    expect(applyReset(saved, everything)).toEqual({
      profile: DEFAULT_PROFILE,
      psLines: [],
      signoffLines: [],
      ownLines: [],
      hiddenLines: [],
      sentMessages: [],
    })
  })

  it('does not change what it was given', () => {
    const before = JSON.stringify(saved)
    applyReset(saved, only('name', 'details', 'choices', 'ownLines'))
    expect(JSON.stringify(saved)).toBe(before)
  })
})

describe('resetCounts', () => {
  it('counts what there is, so empty items can be disabled', () => {
    expect(resetCounts(saved)).toEqual({
      ownLines: 1,
      signoffLines: 1,
      psLines: 1,
      hiddenLines: 2,
      sentMessages: 1,
      name: 1,
      details: 7,
      choices: 1,
    })
    expect(resetCounts(applyReset(saved, only('ownLines', 'name', 'details')))).toMatchObject({
      ownLines: 0,
      name: 0,
      details: 0,
    })
    expect(
      resetCounts({ ...saved, profile: { ...saved.profile, fields: { ...saved.profile.fields, signature: '  ' } } })
        .name,
    ).toBe(0)
  })
})

describe('describeReset', () => {
  const counts = resetCounts(saved)

  it('says what is about to go', () => {
    expect(describeReset(only('name'), counts)).toBe('your name')
    expect(describeReset(only('ownLines', 'name'), counts)).toBe(
      '1 of your openers, context lines and asks and your name',
    )
    expect(describeReset(only('psLines', 'signoffLines', 'name'), counts)).toBe(
      '1 of your sign-off lines, 1 of your P.S. lines and your name',
    )
    expect(describeReset(only('hiddenLines'), counts)).toBe('your list of hidden lines')
    expect(describeReset(only('sentMessages'), counts)).toBe('your list of copied messages')
    expect(describeReset(NO_RESET, counts)).toBe('')
  })
})
