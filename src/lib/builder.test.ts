import { describe, expect, it } from 'vitest'
import {
  type Fields,
  isMessageField,
  PLACEHOLDER_FIELDS,
  PURPOSES,
  type Purpose,
  type PurposeId,
  SIGNOFFS,
} from '../content'
import {
  buildPools,
  type Candidate,
  composeMessage,
  copyBuiltIn,
  copyProblem,
  countCharacters,
  droppedLocksNotice,
  EMPTY_SELECTION,
  editableText,
  editProblem,
  effectiveFormat,
  explainOwnLines,
  fillLine,
  greeting,
  guessArticle,
  isBreakable,
  isRepeat,
  isSameLine,
  limitFor,
  type Mix,
  messageLength,
  moveAwayFromRecent,
  newLineProblem,
  newSignoffProblem,
  type OwnLine,
  ownLineProblem,
  type Part,
  type Picks,
  type Pools,
  PREMIUM_REQUEST_LIMIT,
  placeholdersIn,
  type Random,
  REQUEST_LIMIT,
  readCopy,
  reconcile,
  repeatOf,
  resolveArticle,
  type Selection,
  type Settings,
  type ShuffleContext,
  shuffle,
  signoffRepeatOf,
  textFor,
  toggleArticle,
  unlockedParts,
} from './builder'

const FILLED: Fields = {
  role: 'founding engineer',
  companyType: 'an early-stage startup',
  company: 'Acme',
  service: 'fix billing for startups',
  signature: 'Alex',
  target: 'someone on the payments team at Acme',
  reason: 'how they handle merchant onboarding',
  topic: 'how your team handles onboarding',
  project: 'the billing redesign',
  highlight: 'how we handled the launch',
}

function settings(overrides: Partial<Settings> & { purposeId?: PurposeId } = {}): Settings {
  const { purposeId = 'role', ...rest } = overrides
  const purpose = PURPOSES.find((p) => p.id === purposeId)
  if (!purpose) throw new Error(`No purpose ${purposeId}`)
  return {
    purpose,
    relationship: 'new',
    requestFrom: 'unsure',
    format: 'dm',
    fields: FILLED,
    articleOverride: null,
    psOn: false,
    psLines: [],
    openerOn: true,
    signoffOn: false,
    signoffLines: [],
    ownLines: [],
    hiddenLines: [],
    ...rest,
  }
}

function cycle(...values: number[]): Random {
  let index = 0
  return () => values[index++ % values.length]
}

function candidate(key: string, length: number): Candidate {
  return { key, text: key.repeat(Math.ceil(length / key.length)).slice(0, length) }
}

function manualPools(overrides: Partial<Pools>): Pools {
  const empty = { candidates: [], note: '', unavailable: [], hidden: [] }
  return {
    opener: { candidates: [candidate('o', 20)], note: '', unavailable: [], hidden: [] },
    context: { candidates: [candidate('c', 20)], note: '', unavailable: [], hidden: [] },
    ask: { candidates: [candidate('a', 20)], note: '', unavailable: [], hidden: [] },
    signoff: empty,
    ps: empty,
    ...overrides,
  }
}

function shuffleContext(pools: Pools, picks: Partial<Picks>, format: 'dm' | 'request'): ShuffleContext {
  const selection: Selection = {
    picks: { opener: 'o', context: 'c', ask: 'a', signoff: null, ps: null, ...picks },
    locks: EMPTY_SELECTION.locks,
  }
  const limit = limitFor(format, true)
  return { selection, pools, limit, name: '', signature: '', openerOn: true, signoffOn: false, psOn: false }
}

describe('countCharacters', () => {
  it('counts what a person sees, not UTF-16 units', () => {
    expect('👋'.length).toBe(2)
    expect(countCharacters('👋')).toBe(1)
    expect(countCharacters('Hi Анна, 👋')).toBe(10)
  })

  it('counts line breaks', () => {
    expect(countCharacters('a\n\nb')).toBe(4)
  })
})

describe('articles', () => {
  it('guesses from the first letter', () => {
    expect(guessArticle('AI engineer')).toBe('an')
    expect(guessArticle('  engineer')).toBe('an')
    expect(guessArticle('founding engineer')).toBe('a')
    expect(guessArticle('')).toBe('a')
  })

  it('lets an override win for the same first word only', () => {
    const override = { word: 'ux', article: 'a' as const }
    expect(resolveArticle('UX designer', null)).toBe('an')
    expect(resolveArticle('UX designer', override)).toBe('a')
    expect(resolveArticle('ux researcher', override)).toBe('a')
    expect(resolveArticle('Engineer', override)).toBe('an')
  })

  it('stores a correction and clears it when it matches the guess again', () => {
    const fixed = toggleArticle('UX designer', null)
    expect(fixed).toEqual({ word: 'ux', article: 'a' })
    expect(toggleArticle('UX designer', fixed)).toBeNull()
  })

  it('leaves the override alone while there is no role', () => {
    expect(toggleArticle('  ', null)).toBeNull()
  })
})

describe('fillLine', () => {
  it('fills the role with its article', () => {
    expect(fillLine('I am {a:role} at {company_type}.', FILLED, 'a')).toBe(
      'I am a founding engineer at an early-stage startup.',
    )
    expect(fillLine('Role: {role}.', FILLED, 'a')).toBe('Role: founding engineer.')
  })

  it('uses the article it is given', () => {
    expect(fillLine('Hiring {a:role}.', { ...FILLED, role: 'AI engineer' }, guessArticle('AI engineer'))).toBe(
      'Hiring an AI engineer.',
    )
    expect(fillLine('Hiring {a:role}.', { ...FILLED, role: 'UX designer' }, 'a')).toBe('Hiring a UX designer.')
  })

  it('skips a line when a field it needs is empty or blank', () => {
    expect(fillLine('At {company}.', { ...FILLED, company: '' }, 'a')).toBeNull()
    expect(fillLine('At {company}.', { ...FILLED, company: '   ' }, 'a')).toBeNull()
  })

  it('does not need fields a line does not use', () => {
    expect(fillLine('No placeholders here.', { ...FILLED, role: '' }, 'a')).toBe('No placeholders here.')
  })

  it('never lets an unknown placeholder through', () => {
    expect(fillLine('Hello {nobody}.', FILLED, 'a')).toBeNull()
  })

  it('does not double the full stop when a field ends with one', () => {
    expect(fillLine('We work at {company}.', { ...FILLED, company: 'Acme Inc.' }, 'a')).toBe('We work at Acme Inc.')
  })

  it('does not say "I" twice when the service is typed with it', () => {
    for (const service of ['I fix billing', 'i  fix billing', '  I fix billing.']) {
      expect(fillLine('I {service}.', { ...FILLED, service }, 'a'), service).toBe('I fix billing.')
    }
    // Only the word "I", not a word that starts with it
    expect(fillLine('I {service}.', { ...FILLED, service: 'improve billing' }, 'a')).toBe('I improve billing.')
  })
})

describe('details typed in a natural way', () => {
  const line = (text: string, fields: Partial<Fields>) => {
    const all = { ...FILLED, ...fields }
    return fillLine(text, all, resolveArticle(all.role, null))
  }

  it('do not say the article twice, and keep the one that was typed', () => {
    expect(line("I'm looking for {a:role} role.", { role: 'a founding engineer' })).toBe(
      "I'm looking for a founding engineer role.",
    )
    expect(line('We need {a:role}.', { role: 'a UX designer' })).toBe('We need a UX designer.')
    expect(line('We need {a:role}.', { role: 'An MBA intern' })).toBe('We need an MBA intern.')
    expect(line('We need {a:role}.', { role: 'analyst' })).toBe('We need an analyst.')
  })

  it('do not say "role" or "job" twice, and keep it where the line has neither', () => {
    for (const role of ['sales role', 'sales job', 'Sales Position']) {
      expect(line("I'm looking for {a:role} role.", { role })?.toLowerCase(), role).toBe(
        "i'm looking for a sales role.",
      )
    }
    expect(line('We have {a:role} open.', { role: 'sales role' })).toBe('We have a sales role open.')
    expect(line("I'm looking for {a:role} role.", { role: 'role' })).toBe("I'm looking for a role role.")
    expect(line("I'm looking for {a:role} role.", { role: 'payroll lead' })).toBe(
      "I'm looking for a payroll lead role.",
    )
  })

  it('read on after "I" in what they do', () => {
    const cases = {
      'Help startups ship': 'I help startups ship.',
      'I Help startups ship': 'I help startups ship.',
      'I’m a product designer': 'I am a product designer.',
      'QA mobile apps': 'I QA mobile apps.',
      'help QA teams': 'I help QA teams.',
    }
    for (const [service, expected] of Object.entries(cases)) expect(line('I {service}.', { service })).toBe(expected)
  })

  it('lose a comma at the end, and are empty when there is nothing else', () => {
    expect(line('We are {company}.', { company: 'Acme, ' })).toBe('We are Acme.')
    expect(line('We are {company}.', { company: ',' })).toBeNull()
    const pools = buildPools(settings())
    const { picks } = reconcile(EMPTY_SELECTION, pools, cycle(0))
    const { text } = composeMessage({
      name: 'Sarah, ',
      signature: 'Alex,',
      openerOn: true,
      signoffOn: false,
      psOn: false,
      pools,
      picks,
    })
    expect(text.startsWith('Hi Sarah, ')).toBe(true)
    expect(text.endsWith('\n\nAlex')).toBe(true)
  })

  it('flip between a and an when the article was typed', () => {
    const flipped = toggleArticle('a founding engineer', null)
    expect(resolveArticle('a founding engineer', flipped)).toBe('an')
    expect(toggleArticle('a founding engineer', flipped)).toBeNull()
  })
})

describe('buildPools', () => {
  it('only offers context lines whose fields are filled in', () => {
    const pools = buildPools(settings({ fields: { ...FILLED, companyType: '' } }))
    const texts = pools.context.candidates.map((c) => c.text)
    expect(texts).toContain("I'm looking for my next role as a founding engineer.")
    expect(texts.some((text) => text.includes('early-stage'))).toBe(false)
  })

  it('asks for the missing field when no line can be filled in', () => {
    const pools = buildPools(settings({ fields: { ...FILLED, role: '' } }))
    expect(pools.context.candidates).toEqual([])
    expect(pools.context.note).toBe('Add your role to get this line.')
    expect(pools.context.copyNote).toBe('Add your role to copy this message.')
    expect(pools.context.field).toBe('role')
  })

  it('names every field the closest line is missing', () => {
    const pools = buildPools(settings({ purposeId: 'hiring', fields: { ...FILLED, role: '', company: '' } }))
    expect(pools.context.note).toBe('Add the role you’re hiring for and your company to get this line.')
    expect(pools.context.copyNote).toBe('Add the role you’re hiring for and your company to copy this message.')
    expect(pools.context.missing).toEqual(['role', 'company'])
  })

  it('asks what you do before offering services', () => {
    const pools = buildPools(settings({ purposeId: 'services', fields: { ...FILLED, service: '' } }))
    expect(pools.context.candidates).toEqual([])
    expect(pools.context.note).toBe('Add what you do to get this line.')
    expect(pools.context.field).toBe('service')
  })

  it('keeps "not sure if you knew" for people who knew you', () => {
    const texts = (relationship: 'new' | 'known') =>
      buildPools(settings({ purposeId: 'services', relationship })).context.candidates.map((c) => c.text)
    expect(texts('new').some((text) => text.includes('Not sure if you knew'))).toBe(false)
    expect(texts('known')).toContain('Not sure if you knew, but these days I fix billing for startups.')
  })

  it('keeps openers for the other relationship out', () => {
    const never = buildPools(settings({ relationship: 'new' })).opener.candidates.map((c) => c.text)
    const known = buildPools(settings({ relationship: 'known' })).opener.candidates.map((c) => c.text)
    expect(never).not.toContain("it's been a while.")
    expect(known).toContain("it's been a while.")
    expect(known.some((text) => text.includes('never'))).toBe(false)
  })

  it('keeps "back on the market" for people who knew you', () => {
    const never = buildPools(settings({ relationship: 'new' })).context.candidates.map((c) => c.text)
    const known = buildPools(settings({ relationship: 'known' })).context.candidates.map((c) => c.text)
    expect(never.some((text) => text.includes('back on the market'))).toBe(false)
    expect(known.some((text) => text.includes('back on the market'))).toBe(true)
  })

  it('forces "talked before" for reconnecting, whatever was chosen', () => {
    const pools = buildPools(settings({ purposeId: 'reconnect', relationship: 'new' }))
    expect(pools.opener.candidates.map((c) => c.text)).toContain("it's been a while.")
  })

  it('drops openers that assume a connection from a connection request', () => {
    const dm = buildPools(settings({ format: 'dm' })).opener.candidates.map((c) => c.text)
    const request = buildPools(settings({ format: 'request' })).opener.candidates.map((c) => c.text)
    expect(dm).toContain("we're connected here but have never actually talked.")
    expect(request.some((text) => text.includes('connected'))).toBe(false)
    expect(request.length).toBeGreaterThan(0)
  })

  it('has nothing to pick for the P.S. unless it is on and has lines', () => {
    expect(buildPools(settings()).ps.candidates).toEqual([])
    const withLine = buildPools(settings({ psOn: true, psLines: [{ id: 'x', text: 'I like cats.' }] }))
    expect(withLine.ps.candidates).toEqual([{ key: 'x', text: 'P.S. I like cats.' }])
  })

  it('does not add a second "P.S." and skips blank lines', () => {
    const pools = buildPools(
      settings({
        psOn: true,
        psLines: [
          { id: 'a', text: 'P.S. Already marked.' },
          { id: 'b', text: 'ps no dots' },
          { id: 'c', text: '   ' },
        ],
      }),
    )
    expect(pools.ps.candidates.map((c) => c.text)).toEqual(['P.S. Already marked.', 'ps no dots'])
  })
})

describe('your own lines', () => {
  const own = (overrides: Partial<OwnLine> = {}): OwnLine => ({
    id: 'one',
    purposeId: 'role',
    part: 'opener',
    relationship: 'new',
    text: 'we met at the conference.',
    ...overrides,
  })
  const openers = (config: Partial<Settings> & { purposeId?: PurposeId }) =>
    buildPools(settings(config)).opener.candidates.map((candidate) => candidate.text)

  it('are picked together with the built-in lines', () => {
    const texts = openers({ ownLines: [own()] })
    expect(texts).toContain('we met at the conference.')
    expect(texts).toContain("we've never spoken, so I'll keep it short.")
  })

  it('only show up for their purpose, part and relationship', () => {
    expect(openers({ ownLines: [own({ purposeId: 'hiring' })] })).not.toContain('we met at the conference.')
    expect(openers({ ownLines: [own({ relationship: 'known' })] })).not.toContain('we met at the conference.')
    expect(openers({ relationship: 'known', ownLines: [own({ relationship: 'known' })] })).toContain(
      'we met at the conference.',
    )
    const context = buildPools(settings({ ownLines: [own({ part: 'context', text: 'I like your product.' })] })).context
    expect(context.candidates.map((c) => c.text)).toContain('I like your product.')
    expect(openers({ ownLines: [own({ part: 'ask' })] })).not.toContain('we met at the conference.')
  })

  it('can be for both relationships', () => {
    const lines = [own({ relationship: 'both' })]
    expect(openers({ ownLines: lines })).toContain('we met at the conference.')
    expect(openers({ relationship: 'known', ownLines: lines })).toContain('we met at the conference.')
  })

  it('fill in placeholders and wait for the fields they need', () => {
    const line = own({ part: 'context', relationship: 'both', text: 'I want to join {company_type} as {a:role}.' })
    const filled = buildPools(settings({ ownLines: [line] })).context.candidates.map((c) => c.text)
    expect(filled).toContain('I want to join an early-stage startup as a founding engineer.')
    const empty = buildPools(settings({ fields: { ...FILLED, role: '' }, ownLines: [line] })).context
    expect(empty.candidates).toEqual([])
  })

  it('are skipped, and not asked about, while they use a placeholder that cannot be filled', () => {
    const broken = own({ part: 'context', relationship: 'both', text: 'I run {company}.' })
    const pools = buildPools(settings({ fields: { ...FILLED, role: '' }, ownLines: [broken] }))
    expect(pools.context.note).toBe('Add your role to get this line.')
  })

  it('explain what is wrong with a placeholder', () => {
    const role = PURPOSES[0]
    expect(ownLineProblem('I am {a:role} at {company_type}.', role)).toBeNull()
    expect(ownLineProblem('No placeholders.', role)).toBeNull()
    expect(ownLineProblem('Hello {nobody}.', role)).toBe(
      '{nobody} is not a placeholder this app knows. Use {role}, {a:role} or {company_type} instead, or remove it.',
    )
    expect(ownLineProblem('I run {company}.', role)).toContain('{company} needs a field')
    const reconnect = PURPOSES.find((purpose) => purpose.id === 'reconnect') as Purpose
    expect(ownLineProblem('As {role}.', reconnect)).toContain('Remove it, because this purpose has no placeholders.')
  })

  it('are used by a one-relationship purpose whatever relationship they were saved with', () => {
    // Reconnecting is always "talked before". A line saved as "new" under it used to be picked by nothing.
    const line = own({ purposeId: 'reconnect', relationship: 'new', text: 'zxc' })
    expect(openers({ purposeId: 'reconnect', relationship: 'new', ownLines: [line] })).toContain('zxc')
    expect(openers({ purposeId: 'reconnect', relationship: 'known', ownLines: [line] })).toContain('zxc')
  })

  it('can be marked as direct messages only, and are then left out of a connection request', () => {
    const line = own({ text: "we're connected, so hello.", dmOnly: true })
    expect(openers({ format: 'dm', ownLines: [line] })).toContain("we're connected, so hello.")
    expect(openers({ format: 'request', ownLines: [line] })).not.toContain("we're connected, so hello.")
    expect(openers({ format: 'request', ownLines: [own()] })).toContain('we met at the conference.')
  })

  it('are explained when they are not in play', () => {
    const report = (ownLines: OwnLine[], config: Partial<Settings> = {}) =>
      explainOwnLines(settings({ ownLines, ...config }))
    expect(report([own()])).toEqual([{ id: 'one', part: 'opener', used: true, reason: null }])
    expect(report([own({ purposeId: 'hiring' })])[0].reason).toBe('it belongs to another purpose')
    expect(report([own({ relationship: 'known' })])[0].reason).toBe('it is for "known" but "new" is selected')
    expect(report([own({ dmOnly: true })], { format: 'request' })[0].reason).toBe('it is for direct messages only')
    expect(report([own({ text: '  ' })])[0].reason).toBe('it is empty')
    expect(report([own({ text: 'Hi {nobody}.' })])[0].reason).toContain('{nobody}')
  })

  it('can be picked, shuffled and dropped like any other line', () => {
    const withOwn = buildPools(settings({ ownLines: [own()] }))
    const picked: Selection = {
      picks: { ...EMPTY_SELECTION.picks, opener: 'own:one' },
      locks: { ...EMPTY_SELECTION.locks, opener: true },
    }
    expect(reconcile(picked, withOwn, cycle(0)).locks.opener).toBe(true)
    const deleted = reconcile(picked, buildPools(settings()), cycle(0))
    expect(deleted.picks.opener).not.toBe('own:one')
    expect(deleted.locks.opener).toBe(false)
  })
})

describe('own lines that repeat another line', () => {
  const WHILE = "it's been a while."
  const CURLY = ' It’s been a  while. '
  // For "talked before" only
  const BACK = "I'm back on the market and looking for {a:role} role."
  const line = (overrides: Partial<OwnLine> = {}): OwnLine => ({
    id: 'a',
    purposeId: 'role',
    part: 'opener',
    relationship: 'known',
    text: CURLY,
    ...overrides,
  })
  const known = (config: Partial<Settings> = {}) => settings({ relationship: 'known', ...config })
  const keys = (config: Settings, part: 'opener' | 'context' = 'opener') =>
    buildPools(config)[part].candidates.map((candidate) => candidate.key)

  it('are left out, so a line is picked no more often than the others', () => {
    expect(keys(known({ ownLines: [line()] }))).toEqual(keys(known()))
    expect(repeatOf(line(), known())).toBe('built-in')
    expect(explainOwnLines(known({ ownLines: [line()] }))[0]).toMatchObject({
      used: false,
      reason: 'it is the same as a built-in line',
    })
  })

  it('never make a shuffle show the same line again', () => {
    const pools = buildPools(known({ ownLines: [line()] }))
    const context: ShuffleContext = {
      selection: { ...EMPTY_SELECTION, picks: { ...EMPTY_SELECTION.picks, opener: WHILE } },
      pools,
      limit: null,
      name: '',
      signature: '',
      openerOn: true,
      signoffOn: false,
      psOn: false,
    }
    for (let step = 0; step < 20; step += 1) {
      const { picks } = shuffle(['opener'], context, () => step / 20).selection
      expect(isSameLine(textFor('opener', pools, picks) ?? '', WHILE)).toBe(false)
    }
  })

  it('are said to be hidden when the built-in line is', () => {
    const config = known({ ownLines: [line()], hiddenLines: [WHILE] })
    expect(repeatOf(line(), config)).toBe('hidden')
    expect(explainOwnLines(config)[0].reason).toBe('it is the same as a built-in line that is hidden')
  })

  it('are not repeats where the other line is not used', () => {
    expect(repeatOf(line({ relationship: 'new' }), settings())).toBeNull()
    expect(repeatOf(line({ part: 'ask' }), settings())).toBeNull()
    expect(repeatOf(line({ purposeId: 'followup' }), settings({ purposeId: 'followup' }))).toBeNull()
  })

  it('for both relationships are left out only where they repeat', () => {
    const both = line({ part: 'context', relationship: 'both', text: BACK })
    expect(repeatOf(both, settings())).toBeNull()
    expect(keys(settings({ ownLines: [both] }), 'context')).toContain('own:a')
    expect(keys(known({ ownLines: [both] }), 'context')).not.toContain('own:a')
    expect(repeatOf({ ...both, relationship: 'known' }, settings())).toBe('built-in')
  })

  it('of each other are used once, the first one', () => {
    const mine = line({ text: 'we met in Dubai.' })
    const again = { ...mine, id: 'b', text: 'We met in Dubai.' }
    const config = known({ ownLines: [mine, again] })
    expect(keys(config).filter((key) => key.startsWith('own:'))).toEqual(['own:a'])
    expect(repeatOf(mine, config)).toBeNull()
    expect(repeatOf(again, config)).toBe('own')
  })

  it('of each other keep the one that fits a connection request too', () => {
    const dmOnly = line({ text: 'we met in Dubai.', dmOnly: true })
    const anywhere = line({ id: 'b', text: 'we met in Dubai.' })
    for (const format of ['dm', 'request'] as const) {
      const config = known({ format, ownLines: [dmOnly, anywhere] })
      expect(keys(config).filter((key) => key.startsWith('own:'))).toEqual(['own:b'])
    }
  })

  it('are not left out for one that does not work', () => {
    const broken = line({ part: 'context', relationship: 'both', text: 'I want to be {A:role} again.' })
    const works = { ...broken, id: 'b', text: 'I want to be {a:role} again.' }
    const empty = [line({ text: '' }), line({ id: 'c', text: ' ' })]
    const config = settings({ ownLines: [broken, works, ...empty] })
    expect(keys(config, 'context')).toContain('own:b')
    expect(empty.map((own) => repeatOf(own, config))).toEqual([null, null])
  })

  it('cannot be added', () => {
    const { id: _, ...draft } = line()
    expect(newLineProblem(draft, known())).toContain('already have')
    expect(newLineProblem(draft, known({ hiddenLines: [WHILE] }))).toContain('You hid this line')
    expect(newLineProblem({ ...draft, text: 'we met in Dubai.' }, known())).toBeNull()
    expect(newLineProblem({ ...draft, text: 'we met at {company}.' }, known())).toContain('{company}')
    // The people it is chosen for count, not the ones selected now
    expect(newLineProblem(draft, settings())).toContain('already have')
    expect(newLineProblem({ ...draft, relationship: 'new' }, known())).toBeNull()
  })

  it('include sign-offs', () => {
    const lines = [
      { id: 'a', text: 'best,' },
      { id: 'b', text: 'Warmly,' },
      { id: 'c', text: 'warmly,' },
      { id: 'd', text: 'Cheers,' },
    ]
    const config = settings({ signoffOn: true, signoffLines: lines, hiddenLines: ['Cheers,'] })
    const own = buildPools(config).signoff.candidates.filter((candidate) => candidate.key.startsWith('own:'))
    expect(own).toEqual([{ key: 'own:b', text: 'Warmly,' }])
    expect(lines.map((item) => signoffRepeatOf(item, lines, ['Cheers,']))).toEqual(['built-in', null, 'own', 'hidden'])
    expect(newSignoffProblem('Best,', [], [])).toContain('already have')
    expect(newSignoffProblem('Yours,', lines, [])).toBeNull()
  })
})

describe('editing a copy of a built-in line', () => {
  const DM_ONLY = "we're connected here but have never actually talked."
  const KNOWN_ONLY = "I'm back on the market and looking for {a:role} role."
  const FOR_BOTH = "I'm looking for my next role as {a:role}."

  it('keeps an opener for the relationship and the format the original is for', () => {
    expect(copyBuiltIn('opener', DM_ONLY, ' we never got to talk here. ', 'x', settings())).toEqual({
      id: 'x',
      purposeId: 'role',
      part: 'opener',
      relationship: 'new',
      text: 'we never got to talk here.',
      dmOnly: true,
    })
    const known = copyBuiltIn('opener', 'long time no talk.', 'long time.', 'x', settings({ relationship: 'known' }))
    expect(known).toMatchObject({ relationship: 'known' })
    expect(known).not.toHaveProperty('dmOnly')
  })

  it('keeps a context for one relationship only when the original is', () => {
    const known = settings({ relationship: 'known' })
    expect(copyBuiltIn('context', KNOWN_ONLY, 'I am back.', 'x', known)?.relationship).toBe('known')
    expect(copyBuiltIn('context', FOR_BOTH, 'I want a job.', 'x', known)?.relationship).toBe('both')
  })

  it('uses the relationship of a purpose that has only one', () => {
    const line = copyBuiltIn('opener', 'long time no talk.', 'long time.', 'x', settings({ purposeId: 'reconnect' }))
    expect(line?.relationship).toBe('known')
  })

  it('makes a line that can be picked, with the details filled in', () => {
    const line = copyBuiltIn('context', FOR_BOTH, 'I want to be {a:role} again.', 'x', settings())
    const { candidates } = buildPools(settings({ ownLines: line ? [line] : [] })).context
    expect(candidates).toContainEqual({ key: 'own:x', text: 'I want to be a founding engineer again.' })
  })

  it('gives nothing for a line that is not built in', () => {
    expect(copyBuiltIn('ask', 'own:x', 'Anything.', 'y', settings())).toBeNull()
  })

  it('refuses a line that is already there, built in or their own', () => {
    const ownLines: OwnLine[] = [{ id: 'a', purposeId: 'role', part: 'ask', relationship: 'both', text: 'Any leads?' }]
    expect(copyProblem('ask', '  any  leads? ', settings({ ownLines }))).toContain('already have')
    expect(copyProblem('context', FOR_BOTH.toUpperCase().replace('{A:ROLE}', '{a:role}'), settings())).toContain(
      'already have',
    )
    expect(copyProblem('ask', 'Any leads at all?', settings({ ownLines }))).toBeNull()
  })

  it('refuses a placeholder the purpose cannot fill in', () => {
    expect(copyProblem('context', 'I work at {company}.', settings())).toContain('{company}')
    expect(copyProblem('context', 'I work at {place}.', settings())).toContain('{place}')
  })

  it('does not take spaces, capitals or a curly apostrophe for a change', () => {
    expect(isSameLine("it's been a while.", ' It’s been  a while. ')).toBe(true)
    expect(isSameLine("it's been a while.", "it's been a while")).toBe(false)
  })
})

describe('editing a built-in line as it reads in the message', () => {
  const LOOKING = "I'm looking for {a:role} role at {company_type}."
  const HIRING = "We're hiring {a:role} at {company}."
  const config = (fields: Partial<Fields> = {}, purposeId: PurposeId = 'role') =>
    settings({ purposeId, fields: { ...FILLED, ...fields } })

  it('starts from the finished sentence', () => {
    expect(editableText(LOOKING, config())).toBe("I'm looking for a founding engineer role at an early-stage startup.")
    expect(editableText('Any leads?', config())).toBe('Any leads?')
  })

  it('gives back every built-in line as it was, and shows no detail that is never saved', () => {
    for (const role of ['founding engineer', 'AI engineer', 'sales role']) {
      for (const purpose of PURPOSES) {
        const current = config({ role, company: 'Acme Inc.' }, purpose.id)
        for (const { text } of [...purpose.openers.new, ...purpose.openers.known, ...purpose.context, ...purpose.ask]) {
          const start = editableText(text, current)
          const read = readCopy(text, start, current).text
          // The full stop of "Acme Inc." can stand for the one of the line
          expect(read.replace(/\.$/, ''), text).toBe(text.replace(/\.$/, ''))
          if (placeholdersIn(text).some((name) => isMessageField(PLACEHOLDER_FIELDS[name]))) expect(start).toBe(text)
          else expect(start).not.toContain('{')
        }
      }
    }
  })

  it('puts the placeholders back around the words that changed', () => {
    const typed = "I'm after a founding engineer job, ideally at an early-stage startup."
    const copy = readCopy(LOOKING, typed, config())
    expect(copy.text).toBe("I'm after {a:role} job, ideally at {company_type}.")
    expect(copy.hint).toBe('If you change your role or the kind of company later, your version changes too.')
  })

  it('leaves the article to them when they put a word before the role', () => {
    expect(readCopy(LOOKING, 'I want to be an early founding engineer.', config()).text).toBe(
      'I want to be an early {role}.',
    )
  })

  it('keeps a detail they rewrote as they typed it, and says which', () => {
    const copy = readCopy(LOOKING, "I'm looking for a founding engineer role at a bank.", config())
    expect(copy.text).toBe("I'm looking for {a:role} role at a bank.")
    expect(copy.hint).toBe('If you change the kind of company later, your version stays as it is.')
  })

  it('never saves a line that would read differently from what they typed', () => {
    // With "role" gone from the line, "{role}" would say "sales role"
    const current = config({ role: 'sales role' })
    expect(readCopy(LOOKING, "I'm looking for a sales role at an early-stage startup.", current).text).toBe(LOOKING)
    expect(readCopy(LOOKING, 'I work in sales at an early-stage startup.', current).text).toBe(
      'I work in sales at {company_type}.',
    )
  })

  it('only takes whole words for a detail, and not the name of a placeholder', () => {
    expect(
      readCopy(HIRING, 'Artists: join Art, as a founding engineer.', config({ company: 'Art' }, 'hiring')).text,
    ).toBe('Artists: join {company}, as {a:role}.')
    expect(readCopy(HIRING, 'Be {a:role} at role.', config({ company: 'role' }, 'hiring')).text).toBe(
      'Be {a:role} at {company}.',
    )
  })

  it('takes a detail as it is, whatever characters it has', () => {
    const current = config({ role: 'C++ (senior) dev', company: '$& Söhne' }, 'hiring')
    expect(readCopy(HIRING, "We're hiring a C++ (senior) dev at $& Söhne, today.", current).text).toBe(
      "We're hiring {a:role} at {company}, today.",
    )
  })

  it('keeps the full stop of the line apart from the one of the company', () => {
    const current = config({ company: 'Acme Inc.' }, 'hiring')
    const { text } = readCopy(HIRING, 'We need a founding engineer at Acme Inc.', current)
    expect(text).toBe('We need {a:role} at {company}.')
    expect(fillLine(text, FILLED, 'a')).toBe('We need a founding engineer at Acme.')
  })

  it('shows where a detail goes when it is never saved', () => {
    const intro = "I'd love to talk to {target} about {reason}."
    expect(readCopy(intro, intro, config({}, 'intro')).hint).toBe(
      'Your details go where it says {target} and {reason}.',
    )
  })

  it('works the same for a line of their own, which can be changed to anything but another line', () => {
    const mine: OwnLine = {
      id: 'a',
      purposeId: 'role',
      part: 'context',
      relationship: 'both',
      text: 'I want {a:role} job.',
    }
    const other: OwnLine = { ...mine, id: 'b', text: 'Any {role} work?' }
    const current = { ...config(), ownLines: [mine, other] }
    expect(editableText(mine.text, current)).toBe('I want a founding engineer job.')
    expect(readCopy(mine.text, 'I need a founding engineer job.', current).text).toBe('I need {a:role} job.')
    expect(editProblem(mine, 'I need {a:role} job.', current)).toBeNull()
    expect(editProblem(mine, 'i want {a:role} job.', current)).toBeNull()
    expect(editProblem(mine, 'any {role} work?', current)).toContain('already have')
    expect(editProblem(mine, LOOKING, current)).toContain('already have')
    expect(editProblem(mine, 'I want {place}.', current)).toContain('{place}')
  })

  it('has nothing to say about a line without details', () => {
    expect(readCopy('Any leads?', ' Any leads for me? ', config())).toEqual({ text: 'Any leads for me?', hint: null })
  })
})

describe('hidden lines', () => {
  const WHILE = "it's been a while."
  const pools = (config: Partial<Settings> & { purposeId?: PurposeId }) => buildPools(settings(config))
  const every = (purposeId: PurposeId, part: 'context' | 'ask') =>
    settings({ purposeId }).purpose[part].map((line) => line.text)

  it('cannot be picked for any purpose that has them, and are listed apart', () => {
    for (const purposeId of ['role', 'hiring', 'reconnect', 'services', 'intro'] as const) {
      const config = { purposeId, relationship: 'known' as const }
      const { opener } = pools({ ...config, hiddenLines: [WHILE] })
      expect(opener.candidates).toHaveLength(pools(config).opener.candidates.length - 1)
      expect(opener.candidates.map((line) => line.key)).not.toContain(WHILE)
      expect(opener.hidden).toEqual([{ key: WHILE, text: WHILE }])
    }
  })

  it('are listed only where they could have been used, with the details filled in when there are any', () => {
    expect(pools({ relationship: 'new', hiddenLines: [WHILE] }).opener.hidden).toEqual([])
    const line = "I'm looking for my next role as {a:role}."
    expect(pools({ hiddenLines: [line] }).context.hidden).toEqual([
      { key: line, text: "I'm looking for my next role as a founding engineer." },
    ])
    expect(pools({ hiddenLines: [line], fields: { ...FILLED, role: '' } }).context.hidden[0].text).toBe(line)
  })

  it('go out of the message, with their lock, and another line takes their place', () => {
    const before = pools({ relationship: 'known' })
    const chosen: Selection = {
      picks: { ...EMPTY_SELECTION.picks, opener: WHILE },
      locks: { ...EMPTY_SELECTION.locks, opener: true },
    }
    expect(reconcile(chosen, before).picks.opener).toBe(WHILE)
    const after = reconcile(chosen, pools({ relationship: 'known', hiddenLines: [WHILE] }))
    expect(after.picks.opener).not.toBeNull()
    expect(after.picks.opener).not.toBe(WHILE)
    expect(after.locks.opener).toBe(false)
  })

  it('leave a note that leads to them when every line of a part is hidden', () => {
    const { ask } = pools({ hiddenLines: every('role', 'ask') })
    expect(ask).toMatchObject({ candidates: [], unavailable: [], opensPanel: true })
    expect(ask.note).toBe('You hid every ask that fits here. Show one again, or write your own.')

    const own: OwnLine = { id: 'a', purposeId: 'role', part: 'ask', relationship: 'both', text: 'Any leads?' }
    const withOwn = pools({ hiddenLines: every('role', 'ask'), ownLines: [own] }).ask
    expect(withOwn.candidates.map((line) => line.key)).toEqual(['own:a'])
    expect(withOwn.opensPanel).toBeUndefined()
  })

  it('leave the note too when the lines that are left are for direct messages only', () => {
    const openers = settings()
      .purpose.openers.new.filter((line) => !line.dmOnly)
      .map((line) => line.text)
    const { opener } = pools({ format: 'request', hiddenLines: openers })
    expect(opener.unavailable).toHaveLength(3)
    expect(opener.opensPanel).toBe(true)
  })

  it('do not get in the way of a note about a missing detail', () => {
    const [first] = every('hiring', 'context')
    const { context } = pools({ purposeId: 'hiring', hiddenLines: [first], fields: { ...FILLED, company: '' } })
    expect(context.field).toBe('company')
    expect(context.opensPanel).toBeUndefined()
  })

  it('include sign-offs, and leave only the name when all of them are hidden', () => {
    expect(pools({ signoffOn: true, hiddenLines: ['Cheers,'] }).signoff.candidates).toHaveLength(SIGNOFFS.length - 1)
    const all = pools({ signoffOn: true, hiddenLines: [...SIGNOFFS] })
    expect(all.signoff).toMatchObject({ candidates: [], opensPanel: true })
    const { picks } = reconcile(EMPTY_SELECTION, all)
    const message = composeMessage({
      name: 'Sarah',
      signature: 'Alex',
      openerOn: true,
      signoffOn: true,
      psOn: false,
      pools: all,
      picks,
    })
    expect(message.text).toMatch(/\n\nAlex$/)
    expect(message.complete).toBe(true)
    expect(message.segments).toContainEqual(
      expect.objectContaining({ kind: 'note', part: 'signoff', opensPanel: true }),
    )
  })

  it('do not come back through a line of their own that says the same', () => {
    const own: OwnLine = { id: 'a', purposeId: 'role', part: 'opener', relationship: 'known', text: WHILE }
    const { opener } = pools({ relationship: 'known', hiddenLines: [WHILE], ownLines: [own] })
    expect(opener.candidates.map((line) => line.text)).not.toContain(WHILE)
    expect(opener.hidden).toHaveLength(1)
  })

  it('are pointed to when a copy says the same', () => {
    const [hidden, shown] = every('role', 'ask')
    expect(copyProblem('ask', hidden, settings({ hiddenLines: [hidden] }))).toContain('You hid this line')
    expect(copyProblem('ask', shown, settings({ hiddenLines: [hidden] }))).toContain('already have')
  })
})

describe('lines that cannot be picked yet', () => {
  const unavailable = (config: Partial<Settings> & { purposeId?: PurposeId }, part: 'opener' | 'context' | 'ask') =>
    buildPools(settings(config))[part].unavailable

  it('are listed with the details they are waiting for', () => {
    const lines = unavailable({ fields: { ...FILLED, companyType: '' } }, 'context')
    const waiting = lines.find((line) => line.text.includes('{company_type}'))
    expect(waiting).toMatchObject({ reason: 'Add the kind of company to use it.' })
    expect(waiting?.text).toContain('{a:role}')
    // Every line is either pickable or listed here
    const pools = buildPools(settings({ fields: { ...FILLED, companyType: '' } }))
    expect(pools.context.candidates.length + pools.context.unavailable.length).toBe(PURPOSES[0].context.length - 1)
  })

  it('name every missing detail', () => {
    const lines = unavailable({ purposeId: 'hiring', fields: { ...FILLED, role: '', company: '' } }, 'context')
    expect(lines).toHaveLength(settings({ purposeId: 'hiring' }).purpose.context.length)
    for (const line of lines) {
      // Named in the order the line uses them
      expect(line.reason).toMatch(
        /^Add (the role you’re hiring for and your company|your company and the role you’re hiring for) to use it\.$/,
      )
    }
  })

  it('include direct-message-only lines in a connection request, and not in a message', () => {
    const request = unavailable({ format: 'request' }, 'opener')
    expect(request.map((line) => line.reason)).toEqual([
      'For direct messages only.',
      'For direct messages only.',
      'For direct messages only.',
    ])
    expect(unavailable({ format: 'dm' }, 'opener')).toEqual([])
    const own: OwnLine = {
      id: 'x',
      purposeId: 'role',
      part: 'opener',
      relationship: 'new',
      text: 'we are connected.',
      dmOnly: true,
    }
    expect(unavailable({ format: 'request', ownLines: [own] }, 'opener').map((line) => line.key)).toContain('own:x')
    expect(
      buildPools(settings({ format: 'request', ownLines: [own] })).opener.candidates.map((c) => c.key),
    ).not.toContain('own:x')
  })

  it('do not change what the note asks for', () => {
    const pools = buildPools(settings({ fields: { ...FILLED, role: '' }, format: 'request' }))
    expect(pools.context.note).toBe('Add your role to get this line.')
  })
})

describe('the sign-off', () => {
  const onSettings = (overrides: Partial<Settings> & { purposeId?: PurposeId } = {}) =>
    settings({ openerOn: true, signoffOn: true, ...overrides })

  it('offers the built-in closings and the ones you wrote, and nothing while it is off', () => {
    expect(buildPools(settings()).signoff.candidates).toEqual([])
    const { signoff } = buildPools(
      onSettings({
        signoffLines: [
          { id: 'w', text: '  Warmly,\n' },
          { id: 'e', text: '   ' },
        ],
      }),
    )
    expect(signoff.candidates.map((c) => c.text)).toEqual([...SIGNOFFS, 'Warmly,'])
    expect(signoff.candidates.at(-1)?.key).toBe('own:w')
  })

  it('is the same for every purpose and relationship', () => {
    for (const purposeId of ['role', 'hiring', 'reconnect', 'services', 'intro'] as const) {
      expect(buildPools(onSettings({ purposeId })).signoff.candidates).toHaveLength(SIGNOFFS.length)
    }
  })

  const pools = buildPools(onSettings())
  const picks: Picks = {
    opener: pools.opener.candidates[2].key,
    context: pools.context.candidates[0].key,
    ask: pools.ask.candidates[0].key,
    signoff: 'Best,',
    ps: null,
  }
  const base = { name: 'Sarah', openerOn: true, pools, picks }
  const paragraphs = (message: { text: string }) => message.text.split('\n\n')

  it('goes between the ask and the P.S., with the name on the next line', () => {
    const withPs = buildPools(onSettings({ psOn: true, psLines: [{ id: 'x', text: 'I like cats.' }] }))
    const message = composeMessage({
      name: 'Sarah',
      signature: 'Alex',
      openerOn: true,
      signoffOn: true,
      psOn: true,
      pools: withPs,
      picks: { ...picks, ps: 'x' },
    })
    const [, signoff, ps] = paragraphs(message)
    expect(signoff).toBe('Best,\nAlex')
    expect(ps).toBe('P.S. I like cats.')
    expect(message.segments.find((segment) => segment.part === 'signoff')).toMatchObject({
      kind: 'part',
      text: 'Best,',
    })
  })

  it('waits for your name: without one there is only a note, which is not copied', () => {
    const message = composeMessage({ ...base, signature: '', signoffOn: true, psOn: false })
    expect(paragraphs(message)).toHaveLength(1)
    expect(message.text).not.toContain('Best,')
    expect(message.segments.find((segment) => segment.part === 'signoff')).toMatchObject({
      kind: 'note',
      text: 'Add your name to get a sign-off.',
      field: 'signature',
    })
    // Whitespace is not a name
    expect(composeMessage({ ...base, signature: '   ', signoffOn: true, psOn: false }).text).toBe(message.text)
    // The message can still be copied
    expect(message.complete).toBe(true)
  })

  it('leaves the name alone when the sign-off is off, and nothing when both are missing', () => {
    expect(paragraphs(composeMessage({ ...base, signature: 'Alex', signoffOn: false, psOn: false }))[1]).toBe('Alex')
    expect(paragraphs(composeMessage({ ...base, signature: '', signoffOn: false, psOn: false }))).toHaveLength(1)
  })

  it('counts towards the 300 characters', () => {
    const context = {
      ...shuffleContext(pools, picks, 'request'),
      name: 'Sarah',
      signature: 'Alex',
      openerOn: true,
      signoffOn: true,
      psOn: false,
    }
    const without = messageLength({ ...context, openerOn: true, signoffOn: false }, picks)
    // "Best," and a line break replace nothing: they are added to the name's paragraph
    expect(messageLength(context, picks)).toBe(without + 'Best,\n'.length)
  })

  it('is shuffled and locked like the other parts', () => {
    const context = { ...shuffleContext(pools, picks, 'dm'), name: 'Sarah', openerOn: true, signoffOn: true }
    const selection = { picks, locks: { ...EMPTY_SELECTION.locks, signoff: true } }
    expect(shuffle(['signoff'], { ...context, selection }, cycle(0)).selection.picks.signoff).not.toBeNull()
    expect(unlockedParts(selection, { openerOn: true, signoffOn: true, psOn: false })).not.toContain('signoff')
    expect(unlockedParts(EMPTY_SELECTION, { openerOn: true, signoffOn: true, psOn: false })).toContain('signoff')
    expect(unlockedParts(EMPTY_SELECTION, { openerOn: true, signoffOn: false, psOn: true })).toEqual([
      'opener',
      'context',
      'ask',
      'ps',
    ])
    const result = shuffle(['signoff'], context, cycle(0))
    expect(result.selection.picks.signoff).not.toBe('Best,')
  })

  it('is not a part that can have an empty line before it', () => {
    expect(isBreakable('signoff')).toBe(false)
  })
})

describe('the opener switch', () => {
  const off = (overrides: Partial<Settings> & { purposeId?: PurposeId } = {}) =>
    settings({ openerOn: false, ...overrides })

  it('leaves the opener out of the pools, the message and the character count', () => {
    const on = buildPools(settings())
    const pools = buildPools(off())
    expect(pools.opener.candidates).toEqual([])
    const picksOn = reconcile(EMPTY_SELECTION, on, cycle(0)).picks
    const picks = reconcile(EMPTY_SELECTION, pools, cycle(0)).picks
    expect(picks.opener).toBeNull()
    const withOpener = composeMessage({
      name: 'Sarah',
      signature: '',
      openerOn: true,
      signoffOn: false,
      psOn: false,
      pools: on,
      picks: picksOn,
    })
    const without = composeMessage({
      name: 'Sarah',
      signature: '',
      openerOn: false,
      signoffOn: false,
      psOn: false,
      pools,
      picks,
    })
    expect(without.text.startsWith("Hi Sarah,\n\nI'm looking for")).toBe(true)
    expect(without.segments.some((segment) => segment.part === 'opener')).toBe(false)
    expect(without.text).not.toContain(on.opener.candidates[0].text)
    expect(withOpener.text.length).toBeGreaterThan(without.text.length)
  })

  it('does not stop the message from being complete or copied', () => {
    const pools = buildPools(off())
    const { picks } = reconcile(EMPTY_SELECTION, pools, cycle(0))
    const message = composeMessage({
      name: '',
      signature: '',
      openerOn: false,
      signoffOn: false,
      psOn: false,
      pools,
      picks,
    })
    expect(message.complete).toBe(true)
    // The context and ask are still needed
    const noContext = buildPools(off({ fields: { ...FILLED, role: '' } }))
    const empty = reconcile(EMPTY_SELECTION, noContext, cycle(0)).picks
    expect(
      composeMessage({
        name: '',
        signature: '',
        openerOn: false,
        signoffOn: false,
        psOn: false,
        pools: noContext,
        picks: empty,
      }).complete,
    ).toBe(false)
  })

  it('is read well by every purpose without an opener', () => {
    for (const purposeId of ['role', 'hiring', 'reconnect', 'services', 'intro'] as const) {
      const pools = buildPools(off({ purposeId, relationship: 'known' }))
      const { picks } = reconcile(EMPTY_SELECTION, pools, cycle(0))
      const { text } = composeMessage({
        name: 'Sarah',
        signature: '',
        openerOn: false,
        signoffOn: false,
        psOn: false,
        pools,
        picks,
      })
      // A sentence that starts with a capital letter follows the greeting, on its own line
      expect(text).toMatch(/^Hi Sarah,\n\n[A-Z]/)
    }
  })

  it('is not shuffled or locked while it is off, and is again once it is on', () => {
    expect(unlockedParts(EMPTY_SELECTION, { openerOn: false, signoffOn: false, psOn: false })).toEqual([
      'context',
      'ask',
    ])
    expect(unlockedParts(EMPTY_SELECTION, { openerOn: true, signoffOn: false, psOn: false })).toContain('opener')
  })

  it('makes room in a connection request', () => {
    const pools = buildPools(off())
    const { picks } = reconcile(EMPTY_SELECTION, pools, cycle(0))
    const context = { ...shuffleContext(pools, picks, 'request'), name: 'Sarah', openerOn: false }
    const withOpener = { ...context, pools: buildPools(settings()), openerOn: true }
    const longestOpener = Math.max(...withOpener.pools.opener.candidates.map((c) => c.text.length))
    const picksOn = {
      ...picks,
      opener: withOpener.pools.opener.candidates.find((c) => c.text.length === longestOpener)?.key ?? null,
    }
    expect(messageLength(withOpener, picksOn)).toBeGreaterThan(messageLength(context, picks) + longestOpener - 1)
  })
})

describe('reconcile', () => {
  it('picks a line for every part that has one', () => {
    const pools = buildPools(settings())
    const { picks } = reconcile(EMPTY_SELECTION, pools, cycle(0))
    expect(picks.opener).not.toBeNull()
    expect(picks.context).not.toBeNull()
    expect(picks.ask).not.toBeNull()
    expect(picks.ps).toBeNull()
  })

  it('keeps picks that are still allowed, locked or not', () => {
    const pools = buildPools(settings())
    const first = reconcile(EMPTY_SELECTION, pools, cycle(0))
    const locked: Selection = { picks: first.picks, locks: { ...first.locks, opener: true } }
    expect(reconcile(locked, pools, cycle(0.99))).toEqual(locked)
  })

  it('picks again, and drops the lock, when the line is no longer allowed', () => {
    const never = buildPools(settings({ relationship: 'new' }))
    const first = reconcile(EMPTY_SELECTION, never, cycle(0))
    const locked: Selection = { picks: first.picks, locks: { ...first.locks, opener: true } }
    const known = reconcile(locked, buildPools(settings({ relationship: 'known' })), cycle(0))
    expect(known.picks.opener).not.toBe(first.picks.opener)
    expect(known.locks.opener).toBe(false)
  })

  it('empties a part with nothing to pick', () => {
    const pools = buildPools(settings({ fields: { ...FILLED, role: '' } }))
    const next = reconcile(
      { ...EMPTY_SELECTION, picks: { ...EMPTY_SELECTION.picks, context: 'gone' } },
      pools,
      cycle(0),
    )
    expect(next.picks.context).toBeNull()
  })
})

describe('composeMessage', () => {
  const pools = buildPools(settings({ psOn: true, psLines: [{ id: 'x', text: 'I like cats.' }] }))
  const picks: Picks = {
    opener: pools.opener.candidates[2].key,
    context: pools.context.candidates[0].key,
    ask: pools.ask.candidates[0].key,
    signoff: null,
    ps: 'x',
  }

  it('puts the greeting, opener, context and ask in one paragraph, then the name and the P.S.', () => {
    const message = composeMessage({
      name: 'Sarah',
      signature: 'Alex',
      openerOn: true,
      signoffOn: false,
      psOn: true,
      pools,
      picks,
    })
    expect(message.text).toBe(
      [
        "Hi Sarah, we've never spoken, so I'll keep it short. I'm looking for a founding engineer role at an early-stage startup. If you're hiring, or know a founder who is, I'd love to hear about it.",
        'Alex',
        'P.S. I like cats.',
      ].join('\n\n'),
    )
    expect(message.complete).toBe(true)
  })

  it('drops the name from the greeting when it is empty', () => {
    expect(greeting('')).toBe('Hi,')
    expect(greeting('   ')).toBe('Hi,')
    expect(greeting('  Sarah  ')).toBe('Hi Sarah,')
    expect(
      composeMessage({
        name: '',
        signature: '',
        openerOn: true,
        signoffOn: false,
        psOn: false,
        pools,
        picks,
      }).text.startsWith('Hi, we'),
    ).toBe(true)
  })

  it('leaves out the P.S. and the sign-off when they are off or empty', () => {
    const message = composeMessage({
      name: 'Sarah',
      signature: '  ',
      openerOn: true,
      signoffOn: false,
      psOn: false,
      pools,
      picks,
    })
    expect(message.text).not.toContain('P.S.')
    expect(message.text.split('\n\n')).toHaveLength(1)
  })

  it('shows a note in the place of a part that cannot be filled in, and leaves it out of the text', () => {
    const empty = buildPools(settings({ fields: { ...FILLED, role: '' } }))
    const { picks: emptyPicks } = reconcile(EMPTY_SELECTION, empty, cycle(0))
    const message = composeMessage({
      name: 'Sarah',
      signature: '',
      openerOn: true,
      signoffOn: false,
      psOn: false,
      pools: empty,
      picks: emptyPicks,
    })
    expect(message.complete).toBe(false)
    expect(message.segments.find((segment) => segment.kind === 'note')).toMatchObject({
      part: 'context',
      text: 'Add your role to get this line.',
    })
    expect(message.text).not.toContain('Add your role')
  })

  it('leaves an empty line before a part when asked, in the preview and in the copied text', () => {
    const plain = composeMessage({
      name: 'Sarah',
      signature: 'Alex',
      openerOn: true,
      signoffOn: false,
      psOn: true,
      pools,
      picks,
    })
    const broken = composeMessage({
      name: 'Sarah',
      signature: 'Alex',
      openerOn: true,
      signoffOn: false,
      psOn: true,
      pools,
      picks,
      breaks: { opener: true, context: false, ask: true },
    })
    expect(broken.text.split('\n\n')).toEqual([
      'Hi Sarah,',
      "we've never spoken, so I'll keep it short. I'm looking for a founding engineer role at an early-stage startup.",
      "If you're hiring, or know a founder who is, I'd love to hear about it.",
      'Alex',
      'P.S. I like cats.',
    ])
    // Each empty line takes the place of a space and is one character longer
    expect(countCharacters(broken.text)).toBe(countCharacters(plain.text) + 2)
    expect(broken.segments.map((segment) => segment.text).join('')).toBe(broken.text)
  })

  it('does not block copying because the P.S. is on with no lines', () => {
    const noLines = buildPools(settings({ psOn: true }))
    const base = reconcile(EMPTY_SELECTION, noLines, cycle(0))
    const message = composeMessage({
      name: 'Sarah',
      signature: '',
      openerOn: true,
      signoffOn: false,
      psOn: true,
      pools: noLines,
      picks: base.picks,
    })
    expect(message.complete).toBe(true)
    expect(message.text).not.toContain('P.S.')
  })
})

describe('limitFor', () => {
  it('limits a connection request only, and by more with Premium', () => {
    expect(limitFor('dm', false)).toBeNull()
    expect(limitFor('dm', true)).toBeNull()
    expect(limitFor('request', false)).toBe(200)
    expect(limitFor('request', true)).toBe(300)
  })
})

describe('shuffle', () => {
  const trio = manualPools({
    opener: {
      candidates: [candidate('o', 20), candidate('p', 20), candidate('q', 20)],
      note: '',
      unavailable: [],
      hidden: [],
    },
  })

  it('never picks the line that is shown while another exists', () => {
    for (const value of [0, 0.2, 0.34, 0.5, 0.67, 0.99]) {
      const result = shuffle(['opener'], shuffleContext(trio, { opener: 'p' }, 'dm'), cycle(value))
      expect(result.selection.picks.opener).not.toBe('p')
      expect(result.changed).toBe(true)
    }
  })

  it('reaches every other line', () => {
    const seen = new Set<string | null>()
    for (const value of [0, 0.6]) {
      seen.add(shuffle(['opener'], shuffleContext(trio, { opener: 'o' }, 'dm'), cycle(value)).selection.picks.opener)
    }
    expect(seen).toEqual(new Set(['p', 'q']))
  })

  it('keeps a part that has only one line and says so', () => {
    const result = shuffle(['ask'], shuffleContext(trio, {}, 'dm'), cycle(0))
    expect(result.changed).toBe(false)
    expect(result.selection.picks.ask).toBe('a')
    expect(result.notice).toBe('There is no other line to pick here.')
  })

  it('leaves the other parts and the locks alone', () => {
    const context = shuffleContext(trio, { opener: 'o' }, 'dm')
    const locked = { ...context, selection: { ...context.selection, locks: { ...EMPTY_SELECTION.locks, ask: true } } }
    const result = shuffle(['opener'], locked, cycle(0))
    expect(result.selection.picks.context).toBe('c')
    expect(result.selection.picks.ask).toBe('a')
    expect(result.selection.locks.ask).toBe(true)
  })

  it('shuffles all unlocked parts and skips locked ones', () => {
    const pools = manualPools({
      opener: { candidates: [candidate('o', 20), candidate('p', 20)], note: '', unavailable: [], hidden: [] },
      context: { candidates: [candidate('c', 20), candidate('d', 20)], note: '', unavailable: [], hidden: [] },
      ask: { candidates: [candidate('a', 20), candidate('b', 20)], note: '', unavailable: [], hidden: [] },
    })
    const base = shuffleContext(pools, {}, 'dm')
    const locked: ShuffleContext = {
      ...base,
      selection: { ...base.selection, locks: { ...EMPTY_SELECTION.locks, opener: true } },
    }
    const targets = unlockedParts(locked.selection, { openerOn: true, signoffOn: false, psOn: false })
    expect(targets).toEqual(['context', 'ask'])
    const result = shuffle(targets, locked, cycle(0))
    expect(result.selection.picks).toMatchObject({ opener: 'o', context: 'd', ask: 'b' })
  })

  describe('in a connection request', () => {
    const roomy = (opener: Candidate[]) =>
      manualPools({ opener: { candidates: opener, note: '', unavailable: [], hidden: [] } })

    it('never picks a line that pushes the message over the limit while a shorter one exists', () => {
      const pools = roomy([candidate('o', 20), candidate('p', 25), candidate('q', PREMIUM_REQUEST_LIMIT)])
      for (const value of [0, 0.5, 0.99]) {
        const result = shuffle(['opener'], shuffleContext(pools, { opener: 'o' }, 'request'), cycle(value))
        expect(result.selection.picks.opener).toBe('p')
        const text = composeMessage({
          name: '',
          signature: '',
          openerOn: true,
          signoffOn: false,
          psOn: false,
          pools,
          picks: result.selection.picks,
        }).text
        expect(countCharacters(text)).toBeLessThanOrEqual(PREMIUM_REQUEST_LIMIT)
      }
    })

    it('keeps the current line and says so when nothing else fits', () => {
      const pools = roomy([candidate('o', 20), candidate('q', PREMIUM_REQUEST_LIMIT)])
      const result = shuffle(['opener'], shuffleContext(pools, { opener: 'o' }, 'request'), cycle(0))
      expect(result.changed).toBe(false)
      expect(result.selection.picks.opener).toBe('o')
      expect(result.notice).toBe(
        'No other line fits in 300 characters. Shorten your details, or switch off or unlock a part.',
      )
    })

    it('holds it to 200 characters without Premium', () => {
      const pools = roomy([candidate('o', 20), candidate('p', 25), candidate('q', REQUEST_LIMIT)])
      const context = { ...shuffleContext(pools, { opener: 'o' }, 'request'), limit: limitFor('request', false) }
      for (const value of [0, 0.5, 0.99]) {
        expect(shuffle(['opener'], context, cycle(value)).selection.picks.opener).toBe('p')
      }
      const locked = { ...context, pools: roomy([candidate('o', 20), candidate('q', REQUEST_LIMIT)]) }
      expect(shuffle(['opener'], locked, cycle(0)).notice).toMatch(/^No other line fits in 200 characters\./)
      // The same line is fine with Premium
      const premium = { ...locked, limit: limitFor('request', true) }
      expect(shuffle(['opener'], premium, cycle(0)).selection.picks.opener).toBe('q')
    })

    it('keeps an over-limit line when everything is over', () => {
      const pools = roomy([candidate('o', 310), candidate('q', 320)])
      const result = shuffle(['opener'], shuffleContext(pools, { opener: 'o' }, 'request'), cycle(0))
      expect(result.changed).toBe(false)
      expect(result.selection.picks.opener).toBe('o')
    })

    // Three 20-character lines plus a 20 or 40-character opener, three spaces and the greeting:
    // the longer opener is only 20 characters more, so the name or sign-off decides whether it fits.
    it('counts the name', () => {
      const context: ShuffleContext = {
        ...shuffleContext(roomy([candidate('o', 20), candidate('p', 40)]), { opener: 'o' }, 'request'),
      }
      const long = { ...context, name: 'N'.repeat(220) } // "o" gives 287 characters, "p" gives 307
      expect(shuffle(['opener'], long, cycle(0)).changed).toBe(false)
      expect(shuffle(['opener'], { ...context, name: 'N' }, cycle(0)).changed).toBe(true)
    })

    it('counts the empty lines', () => {
      const context: ShuffleContext = {
        ...shuffleContext(roomy([candidate('o', 20), candidate('p', 40)]), { opener: 'o' }, 'request'),
        name: 'N'.repeat(213), // "p" gives exactly 300 characters, and 301 once the opener has an empty line before it
      }
      expect(shuffle(['opener'], context, cycle(0)).changed).toBe(true)
      const broken = { ...context, breaks: { opener: true, context: false, ask: false } }
      expect(shuffle(['opener'], broken, cycle(0)).changed).toBe(false)
    })

    it('counts the sign-off', () => {
      const context: ShuffleContext = {
        ...shuffleContext(roomy([candidate('o', 20), candidate('p', 40)]), { opener: 'o' }, 'request'),
      }
      const long = { ...context, name: 'N', signature: 'S'.repeat(220) } // "o" gives 290 characters, "p" gives 310
      expect(shuffle(['opener'], long, cycle(0)).changed).toBe(false)
      expect(shuffle(['opener'], { ...long, signature: 'S' }, cycle(0)).changed).toBe(true)
    })

    it('changes fewer parts when changing all of them cannot fit', () => {
      const pools = manualPools({
        opener: { candidates: [candidate('o', 20), candidate('p', 20)], note: '', unavailable: [], hidden: [] },
        ask: { candidates: [candidate('a', 20), candidate('b', 280)], note: '', unavailable: [], hidden: [] },
      })
      const all = unlockedParts(EMPTY_SELECTION, { openerOn: true, signoffOn: false, psOn: false })
      const result = shuffle(all, shuffleContext(pools, {}, 'request'), cycle(0))
      expect(result.changed).toBe(true)
      expect(result.selection.picks).toMatchObject({ opener: 'p', ask: 'a' })
    })
  })
})

describe('staying away from recent messages', () => {
  const lines = (...keys: string[]) => ({
    candidates: keys.map((key) => candidate(key, 20)),
    note: '',
    unavailable: [],
    hidden: [],
  })
  const mix = (opener: string | null, context: string, ask: string): Mix => ({ opener, context, ask })
  const DM = { openerOn: true, signoffOn: false, psOn: false }
  // Every random number from 0 to 1, near enough
  const VALUES = Array.from({ length: 50 }, (_, index) => index / 50)
  const mixesOf = (targets: Part[], context: ShuffleContext, options?: { once: boolean }) =>
    new Set(
      VALUES.flatMap((first) =>
        [0, 0.99, first].map((second) => shuffle(targets, context, cycle(second, first), options)),
      )
        .map(({ selection }) => selection.picks)
        .map(({ opener, context, ask }) => `${opener}${context}${ask}`),
    )

  it('does not make the same message again while there is another one', () => {
    const pools = manualPools({ ask: lines('a', 'b', 'd') })
    const context = { ...shuffleContext(pools, {}, 'dm'), recent: [mix('o', 'c', 'b')] }
    expect(mixesOf(['ask'], context)).toEqual(new Set(['ocd']))
  })

  it('makes it again when there is nothing else, instead of doing nothing', () => {
    const pools = manualPools({ ask: lines('a', 'b') })
    const result = shuffle(['ask'], { ...shuffleContext(pools, {}, 'dm'), recent: [mix('o', 'c', 'b')] })
    expect(result.changed).toBe(true)
    expect(result.selection.picks.ask).toBe('b')
  })

  it('keeps a line that is shown when changing them all would repeat a message', () => {
    const pools = manualPools({ opener: lines('o', 'p'), ask: lines('a', 'b') })
    const context = { ...shuffleContext(pools, {}, 'dm'), recent: [mix('p', 'c', 'b')] }
    expect(mixesOf(['opener', 'ask'], context)).toEqual(new Set(['pca', 'ocb']))
  })

  it('has one line at most in common with a recent message when enough such messages are left', () => {
    const pools = manualPools({
      opener: lines('o', 'p', 'q', 'r'),
      context: lines('c', 'd', 'e', 'f'),
      ask: lines('a', 'b', 'g', 'h'),
    })
    const recent = [mix('p', 'd', 'b'), mix('q', 'e', 'g')]
    const mixes = mixesOf(['opener', 'context', 'ask'], { ...shuffleContext(pools, {}, 'dm'), recent })
    expect(mixes.size).toBeGreaterThan(5)
    for (const text of mixes) {
      for (const { opener, context, ask } of recent) {
        expect([opener, context, ask].filter((key, index) => key === text[index]).length, text).toBeLessThan(2)
      }
    }
  })

  // "p" has two lines in common with the recent message, "q" and "r" have one
  it('does not go back and forth between the last few fresh ones, except for a single pick', () => {
    const pools = manualPools({ opener: lines('o', 'p', 'q', 'r') })
    const context = { ...shuffleContext(pools, {}, 'dm'), recent: [mix('p', 'c', 'x')] }
    expect(mixesOf(['opener'], context)).toEqual(new Set(['pca', 'qca', 'rca']))
    expect(mixesOf(['opener'], context, { once: true })).toEqual(new Set(['qca', 'rca']))
  })

  it('still keeps a connection request within the limit', () => {
    const pools = manualPools({
      opener: {
        ...lines('o', 'p'),
        candidates: [candidate('o', 20), candidate('p', 20), candidate('q', PREMIUM_REQUEST_LIMIT)],
      },
    })
    const context = { ...shuffleContext(pools, {}, 'request'), recent: [mix('p', 'c', 'a')] }
    expect(mixesOf(['opener'], context)).toEqual(new Set(['pca']))
  })

  it('leaves the locked parts alone', () => {
    const pools = manualPools({ opener: lines('o', 'p'), ask: lines('a', 'b') })
    const context = { ...shuffleContext(pools, {}, 'dm'), recent: [mix('p', 'c', 'a')] }
    expect(mixesOf(['opener'], context)).toEqual(new Set(['pca']))
  })

  it('knows a repeat by every line in the message', () => {
    const context = shuffleContext(manualPools({}), {}, 'dm')
    expect(isRepeat(context)).toBe(false)
    expect(isRepeat({ ...context, recent: [mix('o', 'c', 'a')] })).toBe(true)
    expect(isRepeat({ ...context, recent: [mix('p', 'c', 'a')] })).toBe(false)
    // Each line was used, but not together
    expect(isRepeat({ ...context, recent: [mix('o', 'c', 'x'), mix('x', 'c', 'a')] })).toBe(false)
    // An opener that is off is not in the message, whatever is picked for it
    expect(isRepeat({ ...context, openerOn: false, recent: [mix('p', 'c', 'a')] })).toBe(true)
    expect(isRepeat({ ...context, recent: [mix(null, 'c', 'a')] })).toBe(false)
  })

  it('changes lines that were just picked only when they are close to a recent message', () => {
    const pools = manualPools({ opener: lines('o', 'p') })
    const context = shuffleContext(pools, {}, 'dm')
    expect(moveAwayFromRecent(['opener'], { ...context, recent: [mix('p', 'c', 'x')] })).toBe(context.selection)
    expect(moveAwayFromRecent(['opener'], { ...context, recent: [mix('o', 'c', 'x')] }).picks.opener).toBe('p')
  })

  it('works with more mixes than it looks through one by one', () => {
    const many = (prefix: string) => lines(...Array.from({ length: 20 }, (_, index) => `${prefix}${index}`))
    const pools = manualPools({ opener: many('o'), context: many('c'), ask: many('a') })
    const recent = Array.from({ length: 10 }, (_, index) => mix(`o${index}`, `c${index}`, `a${index}`))
    const context = { ...shuffleContext(pools, { opener: 'o0', context: 'c0', ask: 'a0' }, 'dm'), recent }
    for (let index = 0; index < 20; index += 1) {
      const { selection } = shuffle(unlockedParts(context.selection, DM), context)
      expect(isRepeat({ ...context, selection })).toBe(false)
    }
  })
})

describe('following up', () => {
  it('is a direct message whatever format is saved', () => {
    const { purpose } = settings({ purposeId: 'followup' })
    expect(effectiveFormat(purpose, 'request')).toBe('dm')
    expect(effectiveFormat(settings().purpose, 'request')).toBe('request')
  })

  it('has its lines whether or not "talked before" was saved', () => {
    const { openers, context, ask } = settings({ purposeId: 'followup' }).purpose
    for (const relationship of ['new', 'known'] as const) {
      const pools = buildPools(settings({ purposeId: 'followup', relationship }))
      expect(pools.opener.candidates).toHaveLength(openers.new.length)
      expect(pools.context.candidates).toHaveLength(context.length)
      expect(pools.ask.candidates).toHaveLength(ask.length)
    }
  })
})

describe('just connected', () => {
  it('is a direct message whatever format is saved', () => {
    expect(effectiveFormat(settings({ purposeId: 'connected' }).purpose, 'request')).toBe('dm')
  })

  const keys = (config: Partial<Settings> = {}) => {
    const { opener, context, ask } = buildPools(settings({ purposeId: 'connected', ...config }))
    return [opener, context, ask].flatMap(({ candidates }) => candidates.map(({ key }) => key))
  }

  it('has the same openers whether or not "talked before" was saved', () => {
    expect(keys({ relationship: 'known' })).toEqual(keys({ relationship: 'new' }))
  })

  it('has only lines that work either way until you say who sent the request', () => {
    const { openers, context, ask } = settings({ purposeId: 'connected' }).purpose
    const either = [...openers.new, ...context, ...ask].filter((line) => !line.requestFrom).map(({ text }) => text)
    expect(keys()).toEqual(either)
    for (const requestFrom of ['them', 'me'] as const)
      expect(keys({ requestFrom })).toEqual(expect.arrayContaining(either))
  })

  it('never thanks someone for accepting when they sent the request, or the other way round', () => {
    expect(keys({ requestFrom: 'them' })).toEqual(
      expect.arrayContaining(['thanks for the invite.', 'What brought you to my profile?']),
    )
    expect(keys({ requestFrom: 'them' })).not.toContain('thanks for accepting.')
    expect(keys({ requestFrom: 'me' })).toContain('thanks for accepting.')
    expect(keys({ requestFrom: 'me' })).not.toContain('What brought you to my profile?')
  })

  it('replaces a line that no longer fits the answer, even a locked one', () => {
    const chosen = { ...EMPTY_SELECTION, locks: { ...EMPTY_SELECTION.locks, opener: true } }
    chosen.picks = { ...chosen.picks, opener: 'thanks for accepting.' }
    const next = reconcile(chosen, buildPools(settings({ purposeId: 'connected', requestFrom: 'them' })), cycle(0))
    expect(next.picks.opener).toBe('thanks for connecting.')
  })

  it('keeps an edited copy for the answer the original is for', () => {
    const me = settings({ purposeId: 'connected', requestFrom: 'me' })
    const copy = copyBuiltIn('opener', 'thanks for accepting.', 'thanks a lot for accepting.', 'x', me)
    expect(copy).toMatchObject({ requestFrom: 'me' })
    const ownLines = copy ? [copy] : []
    expect(keys({ requestFrom: 'me', ownLines })).toContain('own:x')
    expect(keys({ requestFrom: 'them', ownLines })).not.toContain('own:x')
    expect(keys({ ownLines })).not.toContain('own:x')
    expect(explainOwnLines(settings({ purposeId: 'connected', requestFrom: 'them', ownLines }))[0].reason).toBe(
      'it is for requestFrom "me" but "them" is selected',
    )
  })

  it('compares an own line only with the lines it can be used next to', () => {
    const line: OwnLine = {
      id: 'a',
      purposeId: 'connected',
      part: 'opener',
      relationship: 'new',
      text: 'Thanks for accepting.',
    }
    const config = settings({ purposeId: 'connected', ownLines: [line] })
    // It says nothing about who sent the request, so there is still a place for it
    expect(repeatOf(line, config)).toBeNull()
    expect(repeatOf({ ...line, requestFrom: 'me' }, config)).toBe('built-in')
    expect(repeatOf({ ...line, text: 'thanks for connecting.' }, config)).toBe('built-in')
    // The same words are never in the pool twice
    expect(keys({ requestFrom: 'me', ownLines: [line] })).not.toContain('own:a')
    expect(keys({ requestFrom: 'unsure', ownLines: [line] })).toContain('own:a')
  })

  it('still has a context line before you say what you do', () => {
    const pools = buildPools(settings({ purposeId: 'connected', fields: { ...FILLED, service: '' } }))
    expect(pools.context.candidates.map((c) => c.text)).toEqual([
      "I like to know a bit about the people I'm connected to.",
      "It's not always easy to start a conversation with new people.",
      "Don't expect a sales pitch or an offer from me.",
    ])
  })
})

describe('asking for an intro', () => {
  const intro = (overrides: Partial<Settings> = {}) => buildPools(settings({ purposeId: 'intro', ...overrides }))
  const texts = (pools: Pools) => pools.context.candidates.map((line) => line.text)

  it('says who you want to meet and why', () => {
    expect(texts(intro())).toContain(
      "I'd love to talk to someone on the payments team at Acme about how they handle merchant onboarding.",
    )
  })

  it('asks who you want to meet first, and needs no reason for every line', () => {
    const empty = intro({ fields: { ...FILLED, target: '', reason: '' } })
    expect(empty.context.candidates).toEqual([])
    expect(empty.context.field).toBe('target')
    expect(empty.context.note).toBe('Add who you want to meet to get this line.')
    expect(texts(intro({ fields: { ...FILLED, reason: '' } }))).toEqual([
      "I'm trying to reach someone on the payments team at Acme, and I noticed you might know them.",
      "I'm trying to reach someone on the payments team at Acme.",
      "I'd love to meet someone on the payments team at Acme.",
    ])
  })

  it('reads well when the reason is typed with "about" or a full stop', () => {
    for (const reason of ['about their billing', ' About  their billing. ', 'their billing?']) {
      expect(texts(intro({ fields: { ...FILLED, target: 'Maria', reason } })), reason).toEqual([
        "I'd love to talk to Maria about their billing.",
        "I'm trying to reach Maria, and I noticed you might know them.",
        'I want to ask Maria about their billing, and I thought you might know them.',
        "I'm trying to reach Maria.",
        "I'd love to meet Maria.",
      ])
    }
  })

  it('uses every line in some connection request that fits with Premium', () => {
    for (const relationship of ['new', 'known'] as const) {
      const pools = intro({ relationship, format: 'request', signoffOn: true })
      const context: ShuffleContext = {
        selection: EMPTY_SELECTION,
        pools,
        limit: PREMIUM_REQUEST_LIMIT,
        name: 'Sarah',
        signature: 'Alex',
        openerOn: true,
        signoffOn: true,
        psOn: false,
      }
      const shortest = (part: 'opener' | 'context' | 'ask' | 'signoff') =>
        pools[part].candidates.reduce((a, b) => (b.text.length < a.text.length ? b : a)).key
      const base: Picks = {
        opener: shortest('opener'),
        context: shortest('context'),
        ask: shortest('ask'),
        signoff: shortest('signoff'),
        ps: null,
      }
      for (const part of ['opener', 'context', 'ask'] as const) {
        for (const { key } of pools[part].candidates) {
          expect(messageLength(context, { ...base, [part]: key }), key).toBeLessThanOrEqual(PREMIUM_REQUEST_LIMIT)
        }
      }
    }
  })
})

describe('thanks after a call', () => {
  const thanks = (overrides: Partial<Settings> = {}) => buildPools(settings({ purposeId: 'thanks', ...overrides }))

  it('is a direct message to someone you have talked to, whatever is saved', () => {
    const { purpose } = settings({ purposeId: 'thanks' })
    expect(effectiveFormat(purpose, 'request')).toBe('dm')
    for (const relationship of ['new', 'known'] as const) {
      expect(thanks({ relationship }).opener.candidates).toHaveLength(purpose.openers.known.length)
    }
  })

  it('has more than one line for every part without what you talked about', () => {
    const pools = thanks({ fields: { ...FILLED, topic: '' } })
    for (const part of ['opener', 'context', 'ask'] as const) {
      expect(pools[part].candidates.length, part).toBeGreaterThan(1)
    }
    // And the topic is worth filling in
    expect(thanks().context.candidates.length).toBeGreaterThan(pools.context.candidates.length)
  })

  it('reads well when the topic is typed with "about" or a full stop', () => {
    for (const topic of ['about your roadmap', ' About  your roadmap. ', 'your roadmap?']) {
      expect(fillLine('I enjoyed talking about {topic}, by the way.', { ...FILLED, topic }, 'a'), topic).toBe(
        'I enjoyed talking about your roadmap, by the way.',
      )
    }
  })

  it('names its only placeholder when one of your own lines has another', () => {
    const { purpose } = settings({ purposeId: 'thanks' })
    expect(ownLineProblem('We talked at {company}.', purpose)).toBe(
      '{company} needs a field that “Thanks after a call” does not have. Use {topic} instead, or remove it.',
    )
  })
})

describe('asking for a recommendation', () => {
  const recommend = (overrides: Partial<Settings> = {}) =>
    buildPools(settings({ purposeId: 'recommend', ...overrides }))

  it('is a direct message to someone you have worked with, whatever is saved', () => {
    const { purpose } = settings({ purposeId: 'recommend' })
    expect(effectiveFormat(purpose, 'request')).toBe('dm')
    for (const relationship of ['new', 'known'] as const) {
      expect(recommend({ relationship }).opener.candidates).toHaveLength(purpose.openers.known.length)
    }
  })

  it('has more than one line for every part without the optional details, and more with them', () => {
    const pools = recommend({ fields: { ...FILLED, project: '', highlight: '' } })
    for (const part of ['opener', 'context', 'ask'] as const) {
      expect(pools[part].candidates.length, part).toBeGreaterThan(1)
    }
    expect(recommend().context.candidates.length).toBeGreaterThan(pools.context.candidates.length)
    expect(recommend().ask.candidates.length).toBeGreaterThan(pools.ask.candidates.length)
  })

  it('reads well when the details are typed with the word before them, or a full stop', () => {
    for (const project of ['on the redesign', ' On  the redesign. ', 'the redesign?']) {
      expect(fillLine('Our work on {project}, and the rest.', { ...FILLED, project }, 'a'), project).toBe(
        'Our work on the redesign, and the rest.',
      )
    }
    for (const highlight of ['about the launch', 'the launch.']) {
      expect(fillLine('Maybe a line about {highlight}?', { ...FILLED, highlight }, 'a'), highlight).toBe(
        'Maybe a line about the launch?',
      )
    }
    // Only the whole word
    expect(fillLine('Our work on {project}.', { ...FILLED, project: 'onboarding' }, 'a')).toBe(
      'Our work on onboarding.',
    )
  })
})

describe('droppedLocksNotice', () => {
  const on = { openerOn: true, signoffOn: true, psOn: true }
  const none = EMPTY_SELECTION.locks

  it('says nothing while every lock is still there', () => {
    expect(droppedLocksNotice(none, none, on)).toBeNull()
    expect(droppedLocksNotice({ ...none, ask: true }, { ...none, ask: true }, on)).toBeNull()
  })

  it('names the locked lines that no longer fit the answer', () => {
    const before = settings({ purposeId: 'connected', requestFrom: 'me' })
    const locked: Selection = {
      picks: { ...EMPTY_SELECTION.picks, opener: 'thanks for accepting.' },
      locks: { ...none, opener: true },
    }
    const same = reconcile(locked, buildPools(before))
    expect(droppedLocksNotice(locked.locks, same.locks, on)).toBeNull()
    const after = reconcile(locked, buildPools({ ...before, requestFrom: 'them' }))
    expect(droppedLocksNotice(locked.locks, after.locks, on)).toBe(
      'The opener you locked doesn’t fit any more, so it was replaced and unlocked.',
    )
  })

  it('names several at once', () => {
    expect(droppedLocksNotice({ ...none, opener: true, context: true }, none, on)).toBe(
      'The opener and context you locked don’t fit any more, so they were replaced and unlocked.',
    )
  })

  it('leaves out a part that is switched off, which is not in the message', () => {
    expect(droppedLocksNotice({ ...none, opener: true }, none, { ...on, openerOn: false })).toBeNull()
  })
})

describe('a P.S. that is only used when chosen', () => {
  const CATS = { id: 'cats', text: 'I like cats.', onlyWhenChosen: true }
  const PLANTS = { id: 'plants', text: 'I like plants.' }
  const TREES = { id: 'trees', text: 'I like trees.' }

  function contextWith(psLines: Settings['psLines'], ps: string | null, locked = false, limit: number | null = null) {
    const pools = buildPools(settings({ psOn: true, psLines }))
    const base = reconcile(EMPTY_SELECTION, pools, cycle(0))
    const context: ShuffleContext = {
      selection: { picks: { ...base.picks, ps }, locks: { ...base.locks, ps: locked } },
      pools,
      limit,
      name: 'Sarah',
      signature: 'Alex',
      openerOn: true,
      signoffOn: false,
      psOn: true,
    }
    return context
  }

  it('is listed, but never picked at random', () => {
    const pools = buildPools(settings({ psOn: true, psLines: [CATS, PLANTS] }))
    expect(pools.ps.candidates.map(({ key }) => key)).toEqual(['cats', 'plants'])
    for (let index = 0; index < 20; index += 1) {
      const random = () => index / 20
      expect(reconcile(EMPTY_SELECTION, pools, random).picks.ps).toBe('plants')
      const context = contextWith([CATS, PLANTS, TREES], 'plants')
      expect(shuffle(['opener', 'context', 'ask', 'ps'], context, random).selection.picks.ps).toBe('trees')
    }
  })

  it('stays, with its lock, once it is chosen', () => {
    const { pools, selection } = contextWith([CATS, PLANTS], 'cats', true)
    expect(reconcile(selection, pools)).toEqual(selection)
  })

  it('leaves the message without a P.S. when there is no other, and asks for one', () => {
    const context = contextWith([CATS], null)
    expect(reconcile(EMPTY_SELECTION, context.pools).picks.ps).toBeNull()
    const message = composeMessage({ ...context, picks: context.selection.picks })
    expect(message.complete).toBe(true)
    expect(message.text).not.toContain('P.S.')
    expect(message.segments.at(-1)).toMatchObject({ kind: 'note', part: 'ps', opensPanel: true })
    expect(message.segments.at(-1)?.text).toMatch(/^Choose a P\.S\./)
  })

  it('makes way for another one in a shuffle when it is unlocked, and stays when there is none', () => {
    expect(shuffle(['ps'], contextWith([CATS, PLANTS], 'cats')).selection.picks.ps).toBe('plants')
    const alone = shuffle(['ps'], contextWith([CATS], 'cats'))
    expect(alone.selection.picks.ps).toBe('cats')
    expect(alone.notice).toBe('There is no other line to pick here.')
  })

  it('can stay in a connection request when the others are too long', () => {
    const long = { id: 'long', text: 'x'.repeat(300) }
    const context = contextWith([CATS, long], 'cats', false, PREMIUM_REQUEST_LIMIT)
    const result = shuffle(['opener', 'context', 'ask', 'ps'], context)
    expect(result.changed).toBe(true)
    expect(result.selection.picks.ps).toBe('cats')
  })
})
