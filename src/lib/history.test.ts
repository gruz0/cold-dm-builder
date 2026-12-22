import { describe, expect, it } from 'vitest'
import { EMPTY_SELECTION, type Locks, type Picks, type Pool, type ShuffleContext } from './builder'
import { type History, remember, stepBack } from './history'

function pool(...texts: string[]): Pool {
  return { candidates: texts.map((text) => ({ key: text, text })), unavailable: [], hidden: [], note: '' }
}

function picks(opener: string | null, context: string, ask: string): Picks {
  return { opener, context, ask, signoff: null, ps: null }
}

const LONG = 'x'.repeat(300)

function shuffleContext(
  current: Picks,
  { locks = {}, ...overrides }: Partial<ShuffleContext> & { locks?: Partial<Locks> } = {},
): ShuffleContext {
  return {
    selection: { picks: current, locks: { ...EMPTY_SELECTION.locks, ...locks } },
    pools: {
      opener: pool('o1', 'o2', 'o3'),
      context: pool('c1', 'c2', 'c3', LONG),
      ask: pool('a1', 'a2', 'a3'),
      signoff: pool(),
      ps: pool(),
    },
    format: 'dm',
    name: 'Sarah',
    signature: '',
    openerOn: true,
    signoffOn: false,
    psOn: false,
    ...overrides,
  }
}

const FIRST = picks('o1', 'c1', 'a1')
const SECOND = picks('o2', 'c2', 'a2')
const THIRD = picks('o3', 'c3', 'a3')

describe('remember', () => {
  it('keeps the last 20 messages', () => {
    let history: History = []
    for (let index = 0; index < 25; index += 1) history = remember(history, picks(`o${index}`, 'c1', 'a1'))
    expect(history).toHaveLength(20)
    expect(history[0].opener).toBe('o5')
    expect(history[19].opener).toBe('o24')
  })

  it('does not repeat the same message', () => {
    expect(remember([FIRST, SECOND], { ...SECOND })).toEqual([FIRST, SECOND])
    expect(remember([FIRST, SECOND], FIRST)).toEqual([FIRST, SECOND, FIRST])
  })
})

describe('stepBack', () => {
  it('has nowhere to go without a history', () => {
    expect(stepBack([], shuffleContext(FIRST))).toBeNull()
  })

  it('goes back one message at a time', () => {
    const once = stepBack([FIRST, SECOND], shuffleContext(THIRD))
    expect(once).toEqual({ picks: SECOND, history: [FIRST] })
    const twice = stepBack(once?.history ?? [], shuffleContext(once?.picks ?? THIRD))
    expect(twice).toEqual({ picks: FIRST, history: [] })
  })

  it('leaves a locked part alone', () => {
    const step = stepBack([FIRST], shuffleContext(SECOND, { locks: { ask: true } }))
    expect(step?.picks).toEqual(picks('o1', 'c1', 'a2'))
  })

  it('skips a message that differs only in a locked part', () => {
    const beforePick = picks('o2', 'c2', 'a1')
    const step = stepBack([FIRST, beforePick], shuffleContext(SECOND, { locks: { ask: true } }))
    expect(step).toEqual({ picks: picks('o1', 'c1', 'a2'), history: [] })
  })

  it('has nowhere to go when every part is locked', () => {
    const locks = { opener: true, context: true, ask: true }
    expect(stepBack([FIRST], shuffleContext(SECOND, { locks }))).toBeNull()
  })

  it('keeps the line shown now when the old one is not allowed any more', () => {
    const step = stepBack([picks('deleted', 'c1', 'a1')], shuffleContext(SECOND))
    expect(step?.picks).toEqual(picks('o2', 'c1', 'a1'))
  })

  it('skips a message that would look the same', () => {
    // Without a name the sign-off is not in the message, so going back to another one shows nothing
    const base = shuffleContext({ ...SECOND, signoff: 'Best,' }, { signoffOn: true })
    const context = { ...base, pools: { ...base.pools, signoff: pool('Best,', 'Thanks,') } }
    expect(stepBack([{ ...SECOND, signoff: 'Thanks,' }], context)).toBeNull()
    expect(stepBack([{ ...SECOND, signoff: 'Thanks,' }], { ...context, signature: 'Alex' })?.picks.signoff).toBe(
      'Thanks,',
    )
  })

  it('skips a message over the limit in a connection request, and not in a direct message', () => {
    const long = picks('o1', LONG, 'a1')
    expect(stepBack([FIRST, long], shuffleContext(SECOND, { format: 'request' }))?.picks).toEqual(FIRST)
    expect(stepBack([long], shuffleContext(SECOND, { format: 'request' }))).toBeNull()
    expect(stepBack([long], shuffleContext(SECOND))?.picks).toEqual(long)
  })
})
