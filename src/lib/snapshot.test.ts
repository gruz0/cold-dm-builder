import { describe, expect, it } from 'vitest'
import { EMPTY_MESSAGE_FIELDS, PURPOSES } from '../content'
import { buildPools, EMPTY_SELECTION, type OwnLine, type PsLine, reconcile, type Settings } from './builder'
import type { SentMessage } from './sent'
import { createSetup, createSetupFile, createSnapshot, describeIssues, parseSnapshot } from './snapshot'
import { DEFAULT_PROFILE } from './storage'

const purpose = PURPOSES[2] // reconnecting: always "talked before"

const stuck: OwnLine = { id: 'own-1', purposeId: 'reconnect', part: 'opener', relationship: 'known', text: 'zxc' }
const wrong: OwnLine = { id: 'own-2', purposeId: 'hiring', part: 'opener', relationship: 'new', text: 'abc' }

function snapshotOf(ownLines: OwnLine[], signoffLines: PsLine[] = [], hiddenLines: string[] = []) {
  const profile = { ...DEFAULT_PROFILE, purposeId: 'reconnect' as const, relationship: 'known' as const }
  const settings: Settings = {
    purpose,
    relationship: profile.relationship,
    requestFrom: profile.requestFrom,
    format: 'dm',
    fields: { ...profile.fields, ...EMPTY_MESSAGE_FIELDS, signature: 'Alex & Lisa' },
    articleOverride: null,
    psOn: false,
    psLines: [],
    openerOn: true,
    signoffOn: false,
    signoffLines,
    ownLines,
    hiddenLines,
  }
  const pools = buildPools(settings)
  const selection = reconcile(EMPTY_SELECTION, pools, () => 0)
  const text = createSnapshot({
    profile,
    psLines: [{ id: 'p1', text: 'Hello.' }],
    signoffLines,
    ownLines,
    hiddenLines,
    selection,
    settings,
  })
  return { text, profile, selection }
}

describe('createSnapshot', () => {
  it('is JSON with the setup and leaves the recipient out', () => {
    const { text } = snapshotOf([stuck])
    const data = JSON.parse(text)
    expect(data).toMatchObject({ app: 'cold-dm-builder', version: 1, ownLines: [stuck], psLines: [{ id: 'p1' }] })
    expect(data.diagnostics.messageWithoutName).toMatch(/^Hi,\s/)
  })

  it('shows that the details of an intro are filled in, but not what they say', () => {
    const intro = PURPOSES.find((candidate) => candidate.id === 'intro') as (typeof PURPOSES)[number]
    const profile = { ...DEFAULT_PROFILE, purposeId: intro.id }
    const base: Settings = {
      purpose: intro,
      relationship: 'new',
      requestFrom: 'unsure',
      format: 'dm',
      fields: { ...profile.fields, ...EMPTY_MESSAGE_FIELDS, target: 'Maria at Acme', reason: 'their billing' },
      articleOverride: null,
      psOn: false,
      psLines: [],
      openerOn: true,
      signoffOn: false,
      signoffLines: [],
      ownLines: [],
      hiddenLines: [],
    }
    const copyOf = (settings: Settings) => {
      const selection = reconcile(EMPTY_SELECTION, buildPools(settings), () => 0)
      return createSnapshot({
        profile,
        psLines: [],
        signoffLines: [],
        ownLines: [],
        hiddenLines: [],
        selection,
        settings,
      })
    }

    const text = copyOf(base)
    expect(text).not.toMatch(/Maria|billing/)
    const { diagnostics } = JSON.parse(text)
    expect(diagnostics.messageWithoutName).toContain("I'd love to talk to {target} about {reason}.")
    expect(diagnostics.linesToPickFrom.context).toBe(intro.context.length)

    const { diagnostics: withoutReason } = JSON.parse(copyOf({ ...base, fields: { ...base.fields, reason: ' ' } }))
    expect(withoutReason.linesToPickFrom.context).toBe(3)
  })

  it('shows that what you talked about is filled in, but not what it says', () => {
    const thanks = PURPOSES.find((candidate) => candidate.id === 'thanks') as (typeof PURPOSES)[number]
    const profile = { ...DEFAULT_PROFILE, purposeId: thanks.id }
    const own: OwnLine = { ...stuck, purposeId: 'thanks', part: 'context', text: 'We talked about {topic}.' }
    const settings: Settings = {
      purpose: thanks,
      relationship: 'known',
      requestFrom: 'unsure',
      format: 'dm',
      fields: { ...profile.fields, ...EMPTY_MESSAGE_FIELDS, topic: 'the merger' },
      articleOverride: null,
      psOn: false,
      psLines: [],
      openerOn: true,
      signoffOn: false,
      signoffLines: [],
      ownLines: [own],
      hiddenLines: [],
    }
    const picks = { ...EMPTY_SELECTION.picks, context: `own:${own.id}` }
    const selection = reconcile({ ...EMPTY_SELECTION, picks }, buildPools(settings), () => 0)
    const text = createSnapshot({
      profile,
      psLines: [],
      signoffLines: [],
      ownLines: [own],
      hiddenLines: [],
      selection,
      settings,
    })
    expect(text).not.toContain('merger')
    expect(JSON.parse(text).diagnostics.messageWithoutName).toContain('We talked about {topic}.')
  })

  it('shows that what you worked on is filled in, but not what it says', () => {
    const recommend = PURPOSES.find((candidate) => candidate.id === 'recommend') as (typeof PURPOSES)[number]
    const profile = { ...DEFAULT_PROFILE, purposeId: recommend.id }
    const settings: Settings = {
      purpose: recommend,
      relationship: 'known',
      requestFrom: 'unsure',
      format: 'dm',
      fields: { ...profile.fields, ...EMPTY_MESSAGE_FIELDS, project: 'the merger', highlight: 'the layoffs' },
      articleOverride: null,
      psOn: false,
      psLines: [],
      openerOn: true,
      signoffOn: false,
      signoffLines: [],
      ownLines: [],
      hiddenLines: [],
    }
    const picks = { ...EMPTY_SELECTION.picks, context: recommend.context[0].text, ask: recommend.ask[1].text }
    const text = createSnapshot({
      profile,
      psLines: [],
      signoffLines: [],
      ownLines: [],
      hiddenLines: [],
      selection: reconcile({ ...EMPTY_SELECTION, picks }, buildPools(settings), () => 0),
      settings,
    })
    expect(text).not.toMatch(/merger|layoffs/)
    const { messageWithoutName } = JSON.parse(text).diagnostics
    expect(messageWithoutName).toContain('working with you on {project}.')
    expect(messageWithoutName).toContain('a line about {highlight}?')
  })

  it('says why each own line is or is not in play', () => {
    const { diagnostics } = JSON.parse(snapshotOf([stuck, wrong]).text)
    expect(diagnostics.relationshipUsed).toBe('known')
    expect(diagnostics.ownLines).toEqual([
      { id: 'own-1', part: 'opener', used: true, reason: null },
      { id: 'own-2', part: 'opener', used: false, reason: 'it belongs to another purpose' },
    ])
    // The built-in ones and the one own line that is in play
    expect(diagnostics.linesToPickFrom.opener).toBe(purpose.openers.known.length + 1)
  })

  it('says why a sign-off is or is not in play', () => {
    const signoffs = ['Warmly,', 'Best,', ' '].map((text, index) => ({ id: `s${index}`, text }))
    expect(JSON.parse(snapshotOf([], signoffs).text).diagnostics.signoffLines).toEqual([
      { id: 's0', used: true, reason: null },
      { id: 's1', used: false, reason: 'it is the same as a built-in line' },
      { id: 's2', used: false, reason: 'it is empty' },
    ])
  })
})

describe('parseSnapshot', () => {
  it('gives back what was copied', () => {
    const { text, profile, selection } = snapshotOf([stuck])
    expect(parseSnapshot(text)).toEqual({
      profile,
      copiedMessages: [],
      psLines: [{ id: 'p1', text: 'Hello.' }],
      signoffLines: [],
      ownLines: [stuck],
      hiddenLines: [],
      selection,
      issues: [],
    })
  })

  it('carries your own sign-offs', () => {
    const { text } = snapshotOf([], [{ id: 's1', text: 'Warmly,' }])
    expect(parseSnapshot(text)).toMatchObject({ signoffLines: [{ id: 's1', text: 'Warmly,' }] })
  })

  it('carries the hidden lines, and leaves them out of what can be picked', () => {
    const { text } = snapshotOf([], [], ['long time no talk.'])
    expect(JSON.parse(text).diagnostics.linesToPickFrom.opener).toBe(purpose.openers.known.length - 1)
    expect(parseSnapshot(text)).toMatchObject({ hiddenLines: ['long time no talk.'], issues: [] })
  })

  it('hides nothing for a setup from before lines could be hidden', () => {
    const { hiddenLines, ...old } = JSON.parse(snapshotOf([stuck]).text)
    expect(hiddenLines).toEqual([])
    expect(parseSnapshot(JSON.stringify(old))).toMatchObject({ hiddenLines: [], issues: [] })
  })

  it('reports hidden lines it cannot use', () => {
    const data = JSON.parse(snapshotOf([]).text)
    const load = (hiddenLines: unknown) => parseSnapshot(JSON.stringify({ ...data, hiddenLines }))
    expect(load(['Cheers,', 'no such line.', 7])).toMatchObject({
      hiddenLines: ['Cheers,'],
      issues: [
        { what: 'Hidden line 2 ("no such line.")', skipped: true },
        { what: 'Hidden line 3', why: 'it must be the text of a line', skipped: true },
      ],
    })
    expect(load('Cheers,')).toMatchObject({ hiddenLines: [], issues: [{ what: 'hiddenLines', skipped: true }] })
  })

  it('gives back a setup made for an AI, which has no diagnosis', () => {
    const { text, profile, selection } = snapshotOf([stuck])
    const { diagnostics, ...rest } = JSON.parse(text)
    const setup = createSetup({
      profile,
      selection,
      psLines: rest.psLines,
      signoffLines: [],
      ownLines: [stuck],
      hiddenLines: [],
    })
    expect(JSON.parse(setup)).toEqual(rest)
    expect(parseSnapshot(setup)).toMatchObject({ ownLines: [stuck], issues: [] })
  })

  it('loads a setup pasted with its code fence', () => {
    const { text } = snapshotOf([stuck])
    const fence = '`'.repeat(3)
    for (const fenced of [`${fence}json\n${text}\n${fence}`, `  \n${fence}\n${text}\n${fence}\n`]) {
      expect(parseSnapshot(fenced)).toMatchObject({ ownLines: [stuck], issues: [] })
    }
  })

  it('explains what is wrong with text it cannot load', () => {
    expect(parseSnapshot('{ nope')).toEqual({ error: expect.stringContaining('not valid JSON') })
    expect(parseSnapshot('[]')).toEqual({ error: expect.stringContaining('does not look like') })
    expect(parseSnapshot('{"app":"other"}')).toEqual({ error: expect.stringContaining('does not look like') })
    expect(parseSnapshot('{"app":"cold-dm-builder","version":99}')).toEqual({
      error: expect.stringContaining('different version'),
    })
    expect(parseSnapshot('{"app":"cold-dm-builder","version":1}')).toEqual({
      error: expect.stringContaining('no details'),
    })
  })

  it('sanitises what it loads like a normal save', () => {
    const loaded = parseSnapshot(
      JSON.stringify({
        app: 'cold-dm-builder',
        version: 1,
        profile: { purposeId: 'selling', format: 'fax' },
        ownLines: [{ id: 'x', purposeId: 'role', part: 'ps', relationship: 'new', text: 'bad part' }],
        selection: { picks: { opener: 5, ask: 'a' }, locks: { opener: 'yes', ask: true } },
      }),
    )
    if ('error' in loaded) throw new Error(loaded.error)
    expect(loaded.profile).toEqual({ ...DEFAULT_PROFILE, setupDone: true })
    expect(loaded.ownLines).toEqual([])
    expect(loaded.selection.picks).toEqual({ opener: null, context: null, ask: 'a', signoff: null, ps: null })
    expect(loaded.selection.locks).toEqual({ opener: false, context: false, ask: true, signoff: false, ps: false })
  })
})

describe('what a load reports', () => {
  const wrap = (extra: Record<string, unknown>) =>
    JSON.stringify({ app: 'cold-dm-builder', version: 1, profile: {}, ...extra })

  function issuesOf(extra: Record<string, unknown>) {
    const loaded = parseSnapshot(wrap(extra))
    if ('error' in loaded) throw new Error(loaded.error)
    return loaded.issues
  }

  const good = { id: 'a', purposeId: 'role', part: 'opener', relationship: 'new', text: 'we met at the conference.' }

  it('has nothing to report for a clean setup', () => {
    expect(issuesOf({ ownLines: [good], psLines: [{ id: 'p', text: 'Hi.' }], signoffLines: [] })).toEqual([])
    expect(issuesOf({})).toEqual([])
  })

  it('says which choice in the profile it had to replace', () => {
    expect(issuesOf({ profile: { purposeId: 'selling', relationship: 'known', format: 7 } })).toEqual([
      {
        what: 'profile.purposeId',
        why: '"selling" must be "role", "hiring", "reconnect", "services", "followup", "connected", "intro", "thanks" or "recommend", so "role" was used',
        skipped: false,
      },
      { what: 'profile.format', why: '7 must be "dm" or "request", so "dm" was used', skipped: false },
    ])
  })

  it('keeps who sent the request, and says when it cannot be used', () => {
    const line = { ...good, purposeId: 'connected', text: 'thanks a lot for accepting.' }
    const setup = wrap({
      profile: { purposeId: 'connected', requestFrom: 'me' },
      ownLines: [
        { ...line, id: 'b', requestFrom: 'me' },
        { ...line, id: 'c', text: 'ok, hello.', requestFrom: 'both' },
        { ...good, id: 'd', requestFrom: 'me' },
      ],
    })
    const loaded = parseSnapshot(setup)
    if ('error' in loaded) throw new Error(loaded.error)
    expect(loaded.profile.requestFrom).toBe('me')
    expect(loaded.ownLines.map(({ requestFrom }) => requestFrom)).toEqual(['me', undefined, undefined])
    expect(loaded.issues.map(({ why }) => why)).toEqual([
      'requestFrom must be "them" or "me", so it was ignored',
      'requestFrom is not used for "role", so it was ignored',
    ])
    expect(issuesOf({ profile: { requestFrom: 'nobody' } })[0].why).toBe(
      '"nobody" must be "them", "me" or "unsure", so "unsure" was used',
    )
    // A setup from before the question existed has nothing to report
    expect(issuesOf({ profile: { purposeId: 'connected' } })).toEqual([])
  })

  it('names each own line that was left out, with its place, its text and every reason', () => {
    const issues = issuesOf({
      ownLines: [
        good,
        { ...good, id: 'b', purposeId: 'selling', part: 'ps', relationship: 'sometimes' },
        { ...good, text: 'same id as the first one.' },
        'not an object',
        { purposeId: 'role', part: 'ask', relationship: 'both' },
      ],
    })
    expect(issues.every((issue) => issue.skipped)).toBe(true)
    expect(issues.map((issue) => issue.what)).toEqual([
      'Own line 2 ("we met at the conference.")',
      'Own line 3 ("same id as the first one.")',
      'Own line 4',
      'Own line 5',
    ])
    expect(issues[0].why).toBe(
      'purposeId "selling" must be "role", "hiring", "reconnect", "services", "followup", "connected", "intro", "thanks" or "recommend"; part "ps" must be "opener", "context" or "ask"; relationship "sometimes" must be "new", "known" or "both"',
    )
    expect(issues[1].why).toBe('the id "a" is already used by an earlier line')
    expect(issues[2].why).toBe('it is not an object')
    expect(issues[3].why).toBe('it needs an id, as text; it needs a text, as text')
  })

  it('says what is wrong with a line it kept', () => {
    const issues = issuesOf({
      ownLines: [
        { ...good, id: 'b', text: 'hello {nope}.' },
        { ...good, id: 'c', text: 'ok.', dm_only: true, dmOnly: 'yes' },
        { ...good, id: 'd', text: '{company}', purposeId: 'role' },
      ],
    })
    expect(issues.every((issue) => !issue.skipped)).toBe(true)
    expect(issues[0].why).toContain('{nope} is not a placeholder this app knows')
    expect(issues[1].why).toBe(
      'the key "dm_only" is not used and was ignored; dmOnly must be true or false, so it was treated as false',
    )
    expect(issues[2].why).toContain('needs a field that')
    // They are still loaded
    const loaded = parseSnapshot(wrap({ ownLines: [{ ...good, id: 'b', text: 'hello {nope}.' }] }))
    expect(loaded).toMatchObject({ ownLines: [{ id: 'b' }] })
  })

  it('reports P.S. and sign-off lines it left out, each under its own name', () => {
    const issues = issuesOf({
      psLines: [{ id: 'p', text: 'One.' }, { id: 'p', text: 'Two.' }, { text: 'No id.' }],
      signoffLines: [{ id: 's' }],
    })
    expect(issues).toEqual([
      { what: 'Sign-off line 1', why: 'it needs a text, as text', skipped: true },
      { what: 'P.S. line 2 ("Two.")', why: 'the id "p" is already used by an earlier line', skipped: true },
      { what: 'P.S. line 3 ("No id.")', why: 'it needs an id, as text', skipped: true },
    ])
  })

  it('keeps which P.S. lines are only used when chosen, and reports what it cannot read', () => {
    const setup = {
      psLines: [
        { id: 'a', text: 'One.', onlyWhenChosen: true },
        { id: 'b', text: 'Two.', onlyWhenChosen: false },
        { id: 'c', text: 'Three.', onlyWhenChosen: 'yes' },
      ],
      signoffLines: [{ id: 's', text: 'Warmly,', onlyWhenChosen: true }],
    }
    expect(parseSnapshot(wrap(setup))).toMatchObject({
      psLines: [
        { id: 'a', text: 'One.', onlyWhenChosen: true },
        { id: 'b', text: 'Two.' },
        { id: 'c', text: 'Three.' },
      ],
      signoffLines: [{ id: 's', text: 'Warmly,' }],
    })
    expect(issuesOf(setup)).toEqual([
      {
        what: 'Sign-off line 1 ("Warmly,")',
        why: 'onlyWhenChosen is only for P.S. lines, so it was ignored',
        skipped: false,
      },
      {
        what: 'P.S. line 3 ("Three.")',
        why: 'onlyWhenChosen must be true or false, so it was treated as false',
        skipped: false,
      },
    ])
  })

  it('names lines that repeat another one, and keeps them', () => {
    const extra = {
      hiddenLines: ['Cheers,'],
      ownLines: [
        good,
        // Another purpose than the one in the profile
        { ...good, id: 'b', purposeId: 'hiring', relationship: 'known', text: 'Long time no talk.' },
        { ...good, id: 'c' },
      ],
      signoffLines: [{ id: 's', text: 'Cheers,' }],
    }
    expect(issuesOf(extra)).toEqual([
      {
        what: 'Own line 2 ("Long time no talk.")',
        why: 'it is the same as a built-in line, so it is not used',
        skipped: false,
      },
      {
        what: 'Own line 3 ("we met at the conference.")',
        why: 'it is the same as another own line, so it is not used',
        skipped: false,
      },
      {
        what: 'Sign-off line 1 ("Cheers,")',
        why: 'it is the same as a built-in line that is hidden, so it is not used',
        skipped: false,
      },
    ])
    expect(parseSnapshot(wrap(extra))).toMatchObject({ ownLines: [{}, {}, {}], signoffLines: [{}] })
  })

  it('says when a whole list is not a list', () => {
    expect(issuesOf({ ownLines: { id: 'a' }, psLines: 'none' })).toEqual([
      { what: 'ownLines', why: 'it must be a list, so all of it was ignored', skipped: true },
      { what: 'psLines', why: 'it must be a list, so all of it was ignored', skipped: true },
    ])
  })

  it('cuts a long text short in the report', () => {
    const [issue] = issuesOf({ ownLines: [{ ...good, id: undefined, text: 'x'.repeat(60) }] })
    expect(issue.what).toBe(`Own line 1 ("${'x'.repeat(40)}…")`)
  })

  it('writes the report as text to paste back', () => {
    const text = describeIssues(
      issuesOf({
        ownLines: [
          { ...good, id: 'b', text: '{nope}' },
          { ...good, part: 'ps' },
        ],
      }),
    )
    expect(text).toBe(
      [
        'Left out:',
        '- Own line 2 ("we met at the conference."): part "ps" must be "opener", "context" or "ask".',
        'Loaded, but with a problem:',
        '- Own line 1 ("{nope}"): {nope} is not a placeholder this app knows. Use {role}, {a:role} or {company_type} instead, or remove it.',
      ].join('\n'),
    )
    expect(describeIssues([])).toBe('')
  })
})

describe('createSetupFile', () => {
  const copied: SentMessage = {
    id: 'sent-1',
    date: '2026-12-22',
    purposeId: 'hiring',
    relationship: 'new',
    format: 'request',
    lines: { opener: 'hello there.', ask: 'Interested?' },
    replied: true,
  }
  const state = {
    profile: { ...DEFAULT_PROFILE, premium: true, setupDone: true },
    psLines: [{ id: 'p1', text: 'I like cats.', onlyWhenChosen: true }],
    signoffLines: [{ id: 's1', text: 'Warmly,' }],
    ownLines: [wrong],
    hiddenLines: ["it's been a while."],
    selection: { ...EMPTY_SELECTION, picks: { ...EMPTY_SELECTION.picks, ps: 'p1' } },
  }

  it('gives back everything that was saved, copied messages too', () => {
    const loaded = parseSnapshot(createSetupFile(state, [copied]), 'file')
    expect(loaded).toMatchObject({ ...state, copiedMessages: [copied] })
  })

  it('is the only copy with the copied messages in it', () => {
    expect(createSetup(state)).not.toContain('copiedMessages')
    expect(snapshotOf([]).text).not.toContain('copiedMessages')
    expect(parseSnapshot(createSetup(state))).toMatchObject({ copiedMessages: [], issues: [] })
  })

  it('says how many copied messages it left out', () => {
    const file = JSON.parse(createSetupFile(state, [copied, copied]))
    file.copiedMessages.push({ id: 'sent-2' }, null)
    const loaded = parseSnapshot(JSON.stringify(file), 'file')
    if ('error' in loaded) throw new Error(loaded.error)
    expect(loaded.copiedMessages).toEqual([copied])
    expect(loaded.issues).toEqual([expect.objectContaining({ what: '3 copied messages', skipped: true })])
  })

  it('ignores copied messages that are not a list', () => {
    const loaded = parseSnapshot(JSON.stringify({ ...JSON.parse(createSetup(state)), copiedMessages: 'all' }), 'file')
    if ('error' in loaded) throw new Error(loaded.error)
    expect(loaded.copiedMessages).toEqual([])
    expect(loaded.issues.map(({ what }) => what)).toEqual(['copiedMessages'])
  })

  it('talks about the file when it cannot be loaded, not about pasting', () => {
    const half = createSetupFile(state, []).slice(0, 80)
    for (const text of [half, '', '[]', '{"app":"other"}', '{"app":"cold-dm-builder","version":2}']) {
      const result = parseSnapshot(text, 'file')
      if (!('error' in result)) throw new Error('It loaded')
      expect(result.error).toContain('file')
      expect(result.error).not.toMatch(/paste|copy/i)
    }
  })
})
