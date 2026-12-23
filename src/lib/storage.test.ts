import { describe, expect, it } from 'vitest'
import { EMPTY_SELECTION } from './builder'
import {
  clearMessage,
  DEFAULT_PROFILE,
  loadHiddenLines,
  loadMessage,
  loadOwnLines,
  loadProfile,
  loadPsLines,
  loadSent,
  parseHiddenLines,
  parseMessage,
  parseOwnLines,
  parseProfile,
  parsePsLines,
  parseSent,
  saveHiddenLines,
  saveMessage,
  saveOwnLines,
  saveProfile,
  savePsLines,
  saveSent,
} from './storage'

describe('parseProfile', () => {
  it('falls back to the defaults for nothing, junk or the wrong shape', () => {
    expect(parseProfile(null)).toEqual(DEFAULT_PROFILE)
    expect(parseProfile('not json')).toEqual(DEFAULT_PROFILE)
    expect(parseProfile('[1,2]')).toEqual(DEFAULT_PROFILE)
    expect(parseProfile('"text"')).toEqual(DEFAULT_PROFILE)
  })

  it('reads a saved profile', () => {
    const saved = {
      fields: {
        role: 'UX designer',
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
      requestFrom: 'them',
      format: 'request',
      premium: true,
      psOn: true,
      openerOn: true,
      signoffOn: false,
      lineBreaks: { opener: true, context: false, ask: true },
      setupDone: false,
    }
    expect(parseProfile(JSON.stringify(saved))).toEqual(saved)
  })

  describe('a save from when both purposes had the same role', () => {
    const override = { word: 'ux', article: 'a' }
    const rolesOf = (purposeId: string) => {
      const saved = { fields: { role: 'UX designer' }, articleOverride: override, purposeId }
      const { fields, articleOverride, hiringArticleOverride } = parseProfile(JSON.stringify(saved))
      return { role: fields.role, hiringRole: fields.hiringRole, articleOverride, hiringArticleOverride }
    }
    const looking = { role: 'UX designer', articleOverride: override }
    const hiring = { hiringRole: 'UX designer', hiringArticleOverride: override }

    it('goes to the purpose it was last used for', () => {
      expect(rolesOf('role')).toEqual({ ...looking, hiringRole: '', hiringArticleOverride: null })
      expect(rolesOf('hiring')).toEqual({ ...hiring, role: '', articleOverride: null })
    })

    it('goes to both when the last purpose was another one', () => {
      expect(rolesOf('followup')).toEqual({ ...looking, ...hiring })
    })

    it('is only divided once', () => {
      const first = parseProfile(JSON.stringify({ fields: { role: 'UX designer' }, purposeId: 'role' }))
      const later = parseProfile(JSON.stringify({ ...first, purposeId: 'hiring' }))
      expect(later.fields).toEqual(first.fields)
    })
  })

  it('ignores values it does not recognise, field by field', () => {
    const profile = parseProfile(
      JSON.stringify({
        fields: { role: 42, signature: 'Alex' },
        articleOverride: { word: 'ux', article: 'some' },
        purposeId: 'selling',
        relationship: 'maybe',
        format: 'fax',
        premium: 'yes',
        psOn: 'yes',
        lineBreaks: { opener: 'yes', ask: 1 },
      }),
    )
    // A save without the flag is from before the questions existed, so its owner is already set up
    expect(profile).toEqual({
      ...DEFAULT_PROFILE,
      fields: { ...DEFAULT_PROFILE.fields, signature: 'Alex' },
      setupDone: true,
    })
  })

  it('starts with the new lines on, and keeps a choice that was saved either way', () => {
    expect(DEFAULT_PROFILE.lineBreaks).toEqual({ opener: true, context: true, ask: true })
    expect(parseProfile(null).lineBreaks).toEqual({ opener: true, context: true, ask: true })
    // A save from before the new lines had a setting gets the default
    expect(parseProfile(JSON.stringify({ setupDone: true })).lineBreaks).toEqual(DEFAULT_PROFILE.lineBreaks)
    // A choice to have them off stays off
    const off = { opener: false, context: false, ask: false }
    expect(parseProfile(JSON.stringify({ setupDone: true, lineBreaks: off })).lineBreaks).toEqual(off)
    expect(parseProfile(JSON.stringify({ lineBreaks: { opener: false } })).lineBreaks).toEqual({
      opener: false,
      context: true,
      ask: true,
    })
  })

  it('asks the first-visit questions of a new visitor and not of someone with an older save', () => {
    expect(DEFAULT_PROFILE.setupDone).toBe(false)
    expect(parseProfile(null).setupDone).toBe(false)
    expect(parseProfile(JSON.stringify({ purposeId: 'hiring' })).setupDone).toBe(true)
    expect(parseProfile(JSON.stringify({ setupDone: false })).setupDone).toBe(false)
    expect(parseProfile(JSON.stringify({ setupDone: 'yes' })).setupDone).toBe(true)
  })

  it('puts an opener in the message unless it was switched off', () => {
    expect(DEFAULT_PROFILE.openerOn).toBe(true)
    expect(parseProfile(JSON.stringify({ openerOn: false })).openerOn).toBe(false)
    expect(parseProfile(JSON.stringify({ openerOn: 0 })).openerOn).toBe(true)
    expect(parseProfile(null).openerOn).toBe(true)
  })

  it('puts a sign-off in the message unless it was switched off', () => {
    expect(DEFAULT_PROFILE.signoffOn).toBe(true)
    expect(parseProfile(JSON.stringify({ openerOn: true, signoffOn: false })).signoffOn).toBe(false)
    expect(parseProfile(JSON.stringify({ signoffOn: 'no' })).signoffOn).toBe(true)
    expect(parseProfile(null).signoffOn).toBe(true)
  })

  it('never stores a recipient name', () => {
    expect(Object.keys(parseProfile(JSON.stringify({ name: 'Sarah' })))).not.toContain('name')
  })
})

describe('parsePsLines', () => {
  it('keeps well-formed lines and drops the rest', () => {
    const lines = parsePsLines(
      JSON.stringify([{ id: 'a', text: 'One' }, { id: 'a', text: 'Same id' }, { id: 2, text: 'Bad' }, 'plain', null]),
    )
    expect(lines).toEqual([{ id: 'a', text: 'One' }])
  })

  it('returns nothing for junk', () => {
    expect(parsePsLines(null)).toEqual([])
    expect(parsePsLines('{}')).toEqual([])
    expect(parsePsLines('oops')).toEqual([])
  })
})

describe('parseOwnLines', () => {
  const good = { id: 'a', purposeId: 'hiring', part: 'ask', relationship: 'both', text: 'Hello.' }

  it('keeps well-formed lines', () => {
    expect(parseOwnLines(JSON.stringify([good]))).toEqual([good])
  })

  it('drops lines with an unknown purpose, part or relationship, a missing id or a repeated id', () => {
    const lines = parseOwnLines(
      JSON.stringify([
        good,
        { ...good, id: 'b', purposeId: 'selling' },
        { ...good, id: 'c', part: 'ps' },
        { ...good, id: 'd', relationship: 'maybe' },
        { ...good, id: 2 },
        { ...good, text: 'Same id' },
        'plain',
      ]),
    )
    expect(lines).toEqual([good])
  })

  it('keeps the direct-messages-only flag, and only when it is exactly true', () => {
    const lines = parseOwnLines(
      JSON.stringify([
        { ...good, dmOnly: true },
        { ...good, id: 'b', dmOnly: 'yes' },
      ]),
    )
    expect(lines[0]).toEqual({ ...good, dmOnly: true })
    expect(lines[1]).toEqual({ ...good, id: 'b' })
  })

  it('returns nothing for junk', () => {
    expect(parseOwnLines(null)).toEqual([])
    expect(parseOwnLines('{}')).toEqual([])
    expect(parseOwnLines('oops')).toEqual([])
  })
})

describe('parseHiddenLines', () => {
  it('keeps built-in lines and sign-offs, once each', () => {
    expect(parseHiddenLines(JSON.stringify(['long time no talk.', 'Cheers,', 'long time no talk.']))).toEqual([
      'long time no talk.',
      'Cheers,',
    ])
  })

  it('gives a line back as the app writes it', () => {
    expect(parseHiddenLines(JSON.stringify([' It’s been a while. ']))).toEqual(["it's been a while."])
  })

  it('drops lines the app does not have, and junk', () => {
    expect(parseHiddenLines(JSON.stringify(['a line from an old version.', null, 3]))).toEqual([])
    expect(parseHiddenLines('{}')).toEqual([])
    expect(parseHiddenLines('oops')).toEqual([])
    expect(parseHiddenLines(null)).toEqual([])
  })
})

describe('with storage blocked', () => {
  // Vitest runs in Node here, where there is no localStorage: every call must behave like a blocked one
  it('loads the defaults and does not throw on save', () => {
    expect(typeof localStorage).toBe('undefined')
    expect(loadProfile()).toEqual(DEFAULT_PROFILE)
    expect(loadPsLines()).toEqual([])
    expect(loadOwnLines()).toEqual([])
    expect(loadHiddenLines()).toEqual([])
    expect(() => saveProfile(DEFAULT_PROFILE)).not.toThrow()
    expect(() => savePsLines([{ id: 'a', text: 'One' }])).not.toThrow()
    expect(() => saveOwnLines([])).not.toThrow()
    expect(() => saveHiddenLines([])).not.toThrow()
    expect(typeof sessionStorage).toBe('undefined')
    expect(loadMessage()).toBeNull()
    expect(() => saveMessage({ selection: EMPTY_SELECTION, setAside: {}, copied: false })).not.toThrow()
    expect(() => clearMessage()).not.toThrow()
  })
})

describe('parseMessage', () => {
  it('reads a saved message', () => {
    const saved = {
      selection: {
        picks: { opener: 'long time no talk.', context: 'own:1', ask: 'Any news?', signoff: 'Best,', ps: null },
        locks: { opener: true, context: false, ask: false, signoff: false, ps: false },
      },
      setAside: { context: { key: 'I enjoyed talking about {topic}.', locked: true, standIn: 'own:1' } },
      copied: true,
    }
    expect(parseMessage(JSON.stringify(saved))).toEqual(saved)
  })

  it('has nothing to go back to for nothing, junk or the wrong shape', () => {
    for (const raw of [null, '', 'not json', '[]', '"text"', '{}', '{"selection":[]}']) {
      expect(parseMessage(raw)).toBeNull()
    }
  })

  it('leaves out what it cannot read', () => {
    const saved = {
      selection: { picks: { opener: 5, ask: 'Any news?', other: 'x' }, locks: { ask: 'yes' } },
      setAside: { opener: 'text', context: { locked: true }, ask: { key: 'a', locked: 1, standIn: 7 }, other: {} },
      copied: 'yes',
    }
    expect(parseMessage(JSON.stringify(saved))).toEqual({
      selection: { ...EMPTY_SELECTION, picks: { ...EMPTY_SELECTION.picks, ask: 'Any news?' } },
      setAside: { ask: { key: 'a', locked: false, standIn: null } },
      copied: false,
    })
  })
})

describe('details that can name someone else', () => {
  it('are not read into the profile that gets saved', () => {
    const profile = parseProfile(JSON.stringify({ purposeId: 'intro', fields: { target: 'Maria', reason: 'billing' } }))
    expect(profile.purposeId).toBe('intro')
    expect(profile.fields).toEqual(DEFAULT_PROFILE.fields)
    expect(profile.fields).not.toHaveProperty('target')
  })

  it('and neither is what you talked about', () => {
    const profile = parseProfile(JSON.stringify({ purposeId: 'thanks', fields: { topic: 'the merger' } }))
    expect(profile.purposeId).toBe('thanks')
    expect(profile.fields).toEqual(DEFAULT_PROFILE.fields)
    expect(profile.fields).not.toHaveProperty('topic')
  })

  it('or what you worked on with someone', () => {
    const fields = { project: 'the redesign', highlight: 'the launch' }
    const profile = parseProfile(JSON.stringify({ purposeId: 'recommend', fields }))
    expect(profile.purposeId).toBe('recommend')
    expect(profile.fields).toEqual(DEFAULT_PROFILE.fields)
  })
})

describe('parseSent', () => {
  const message = {
    id: 'm1',
    date: '2026-12-22',
    purposeId: 'hiring',
    relationship: 'known',
    format: 'request',
    lines: { opener: "it's been a while.", ask: 'Should I send you the details?' },
    replied: true,
  }

  it('reads back what was saved', () => {
    expect(parseSent(JSON.stringify([message]))).toEqual([message])
  })

  it('drops what makes no sense and keeps the rest', () => {
    const broken = [
      null,
      { ...message, id: '' },
      { ...message, id: 'm2', purposeId: 'spam' },
      { ...message, id: 'm3', date: 'yesterday' },
      { ...message, id: 'm4', lines: null },
      message,
      message,
    ]
    expect(parseSent(JSON.stringify(broken))).toEqual([message])
    expect(parseSent('not json')).toEqual([])
    expect(parseSent('{}')).toEqual([])
  })

  it('keeps nothing it does not know, such as a name', () => {
    const extra = { ...message, name: 'Sarah', lines: { ...message.lines, name: 'Sarah', context: 7 } }
    expect(parseSent(JSON.stringify([extra]))).toEqual([message])
  })

  it('says when there is nothing to read, so that this tab keeps what it has', () => {
    expect(loadSent()).toBeNull()
    expect(() => saveSent([])).not.toThrow()
  })
})
