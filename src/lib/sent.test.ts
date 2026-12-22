import { describe, expect, it } from 'vitest'
import { EMPTY_MESSAGE_FIELDS, PURPOSES } from '../content'
import { buildPools, composeMessage, type OwnLine, type Picks, type Settings } from './builder'
import {
  linesIn,
  lineUse,
  localDate,
  MAX_SENT,
  mergeSent,
  recentMixes,
  recordSent,
  type SentMessage,
  sentText,
  setReplied,
  writtenLine,
} from './sent'

const message = (id: string, changes: Partial<SentMessage> = {}): SentMessage => ({
  id,
  date: '2026-12-22',
  purposeId: 'hiring',
  relationship: 'new',
  format: 'dm',
  lines: { opener: 'hello there.', context: 'We need {a:role} at {company}.', ask: 'Interested?', signoff: 'Best,' },
  replied: false,
  ...changes,
})

const ownLine: OwnLine = {
  id: 'o1',
  purposeId: 'intro',
  part: 'ask',
  relationship: 'both',
  text: 'Could {target} be up for a chat?',
}
const userLines = {
  ownLines: [ownLine],
  signoffLines: [{ id: 's1', text: 'Warmly,' }],
  psLines: [{ id: 'p1', text: 'I like cats.' }],
}

describe('writtenLine', () => {
  it('finds the line behind each kind of key', () => {
    expect(writtenLine('opener', "it's been a while.", userLines)).toBe("it's been a while.")
    expect(writtenLine('ask', 'own:o1', userLines)).toBe('Could {target} be up for a chat?')
    expect(writtenLine('signoff', 'own:s1', userLines)).toBe('Warmly,')
    expect(writtenLine('ps', 'p1', userLines)).toBe('I like cats.')
    expect(writtenLine('ask', 'own:gone', userLines)).toBeNull()
  })
})

describe('linesIn', () => {
  const settings: Settings = {
    purpose: PURPOSES.find(({ id }) => id === 'intro') ?? PURPOSES[0],
    relationship: 'new',
    requestFrom: 'unsure',
    format: 'dm',
    fields: {
      role: '',
      companyType: '',
      company: '',
      service: '',
      signature: 'Alex',
      ...EMPTY_MESSAGE_FIELDS,
      target: 'Priya',
      reason: 'merchant onboarding',
    },
    articleOverride: null,
    openerOn: true,
    psOn: true,
    signoffOn: true,
    hiddenLines: [],
    ...userLines,
  }
  const picks: Picks = {
    opener: "we've never spoken, so I'll keep it short.",
    context: "I'd love to talk to {target} about {reason}.",
    ask: 'own:o1',
    signoff: 'own:s1',
    ps: 'p1',
  }
  const compose = (signature: string) =>
    composeMessage({
      name: 'Sarah',
      signature,
      openerOn: true,
      signoffOn: true,
      psOn: true,
      pools: buildPools(settings),
      picks,
    })

  it('keeps the lines as written, without the names and details that were in the message', () => {
    const sent = compose('Alex')
    expect(sent.text).toContain('Priya')
    const lines = linesIn(sent, picks, userLines)
    expect(lines).toEqual({
      opener: "we've never spoken, so I'll keep it short.",
      context: "I'd love to talk to {target} about {reason}.",
      ask: 'Could {target} be up for a chat?',
      signoff: 'Warmly,',
      ps: 'I like cats.',
    })
    expect(JSON.stringify(lines)).not.toMatch(/Sarah|Priya|merchant|Alex/)
  })

  it('leaves out a sign-off that was not in the message, because there was no name under it', () => {
    expect(linesIn(compose(''), picks, userLines)).not.toHaveProperty('signoff')
  })
})

describe('recordSent', () => {
  it('adds a new message at the end', () => {
    expect(recordSent([message('a')], message('b')).map(({ id }) => id)).toEqual(['a', 'b'])
  })

  it('counts the same message for the same person once', () => {
    const list = [message('a')]
    expect(recordSent(list, message('a', { date: '2026-12-23' }))).toBe(list)
  })

  it('replaces an earlier copy for the same person when the lines changed', () => {
    const changed = message('a', { lines: { ask: 'Curious?' } })
    expect(recordSent([message('a'), message('b')], changed)).toEqual([message('b'), changed])
  })

  it('never replaces the message that got a reply', () => {
    const list = [message('a', { replied: true })]
    expect(recordSent(list, message('a', { lines: { ask: 'Curious?' } }))).toBe(list)
  })

  it('forgets the oldest ones when there are too many', () => {
    const full = Array.from({ length: MAX_SENT }, (_, index) => message(`m${index}`))
    const next = recordSent(full, message('new'))
    expect(next).toHaveLength(MAX_SENT)
    expect(next[0].id).toBe('m1')
    expect(next.at(-1)?.id).toBe('new')
  })
})

describe('lineUse', () => {
  const list = [
    message('a', { replied: true }),
    message('b'),
    message('c', { purposeId: 'services', replied: true }),
    message('d', { lines: { ask: 'Something else?' } }),
  ]

  it('counts an opener, a context line or an ask for one purpose', () => {
    expect(lineUse(list, 'opener', 'hello there.', 'hiring')).toEqual({ copied: 2, replies: 1 })
    expect(lineUse(list, 'opener', 'hello there.', 'services')).toEqual({ copied: 1, replies: 1 })
  })

  it('counts a sign-off for every purpose', () => {
    expect(lineUse(list, 'signoff', 'Best,', 'role')).toEqual({ copied: 3, replies: 2 })
  })

  it('keeps the parts apart, and starts again for a line that was reworded', () => {
    expect(lineUse(list, 'ask', 'hello there.', 'hiring')).toEqual({ copied: 0, replies: 0 })
    expect(lineUse(list, 'opener', 'hello again.', 'hiring')).toEqual({ copied: 0, replies: 0 })
    expect(lineUse(list, 'opener', 'Hello  there.', 'hiring').copied).toBe(2)
  })
})

describe('recentMixes', () => {
  const pool = (...keys: string[]) => ({
    candidates: keys.map((key) => ({ key, text: key })),
    unavailable: [],
    hidden: [],
    note: '',
  })
  const pools = {
    opener: pool('hello there.', 'hi again.'),
    context: pool('We need {a:role} at {company}.'),
    ask: pool('Interested?', 'own:o1'),
    signoff: pool('Best,'),
    ps: pool(),
  }

  it('finds the lines that can be picked now, built-in and own, and leaves out the rest', () => {
    const own = message('b', { lines: { opener: 'Hello  there.', context: 'Gone.', ask: ownLine.text } })
    expect(recentMixes([message('a'), own], 'hiring', pools, userLines)).toEqual([
      { opener: 'hello there.', context: 'We need {a:role} at {company}.', ask: 'Interested?' },
      { opener: 'hello there.', context: null, ask: 'own:o1' },
    ])
  })

  it('has the last ten for the purpose, whether or not they got a reply', () => {
    const list = Array.from({ length: 12 }, (_, index) =>
      message(`${index}`, { replied: index % 2 === 0, lines: { opener: index < 2 ? 'hi again.' : 'hello there.' } }),
    )
    const mixes = recentMixes([...list, message('other', { purposeId: 'role' })], 'hiring', pools, userLines)
    expect(mixes).toHaveLength(10)
    expect(mixes.every(({ opener }) => opener === 'hello there.')).toBe(true)
    expect(recentMixes(list, 'intro', pools, userLines)).toEqual([])
  })
})

describe('mergeSent', () => {
  const ids = (list: SentMessage[]) => list.map(({ id }) => id)

  it('restores everything into an empty list, in the same order', () => {
    const saved = [message('b'), message('a'), message('c')]
    expect(mergeSent([], saved)).toEqual(saved)
  })

  it('changes nothing when the file has nothing new', () => {
    const list = [message('a'), message('b', { replied: true })]
    expect(mergeSent(list, list)).toEqual(list)
    expect(mergeSent(list, [])).toEqual(list)
  })

  it('puts them in order of date, with the ones from here last on the same day', () => {
    const list = [message('here-1', { date: '2026-12-20' }), message('here-2', { date: '2026-12-22' })]
    const loaded = [message('file-1', { date: '2026-12-21' }), message('file-2', { date: '2026-12-22' })]
    expect(ids(mergeSent(list, loaded))).toEqual(['here-1', 'file-1', 'file-2', 'here-2'])
  })

  it('keeps a reply marked in either place', () => {
    const marked = (id: string, replied: boolean) => message(id, { replied })
    const merged = mergeSent([marked('a', true), marked('b', false)], [marked('a', false), marked('b', true)])
    expect(merged.map(({ replied }) => replied)).toEqual([true, true])
  })

  it('keeps the message that got the reply, or else the one from here', () => {
    const here = message('a', { lines: { ask: 'Here?' } })
    const file = message('a', { lines: { ask: 'In the file?' } })
    expect(mergeSent([here], [file])).toEqual([here])
    expect(mergeSent([here], [{ ...file, replied: true }])).toEqual([{ ...file, replied: true }])
  })

  it('drops the oldest over the limit', () => {
    const list = Array.from({ length: MAX_SENT }, (_, index) => message(`here-${index}`))
    const merged = mergeSent(list, [message('old', { date: '2026-01-01' }), message('new', { date: '2026-12-23' })])
    expect(merged).toHaveLength(MAX_SENT)
    expect(ids(merged)).not.toContain('old')
    expect(merged.at(-1)?.id).toBe('new')
  })
})

describe('setReplied', () => {
  it('marks one message, and takes it back', () => {
    const marked = setReplied([message('a'), message('b')], 'a', true)
    expect(marked.map(({ replied }) => replied)).toEqual([true, false])
    expect(setReplied(marked, 'a', false)).toEqual([message('a'), message('b')])
  })
})

describe('sentText', () => {
  it('shows the lines with "…" where the details were, without the sign-off', () => {
    expect(sentText(message('a'))).toBe('hello there. We need … at … Interested?')
    expect(sentText(message('a', { lines: { ask: 'Curious?', ps: 'P.S. I like cats.' } }))).toBe(
      'Curious? P.S. I like cats.',
    )
  })
})

describe('localDate', () => {
  it('uses the day where the person is', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})
