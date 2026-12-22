import { describe, expect, it } from 'vitest'
import { EMPTY_SELECTION, type Part, type Pool, type Pools, type Selection } from './builder'
import { bringBack, putAside } from './set-aside'

function pool(...texts: string[]): Pool {
  return { candidates: texts.map((text) => ({ key: text, text })), unavailable: [], hidden: [], note: '' }
}

function pools(overrides: Partial<Pools> = {}): Pools {
  return {
    opener: pool('o1', 'o2'),
    context: pool('c1', 'c2'),
    ask: pool('a1'),
    signoff: pool(),
    ps: pool(),
    ...overrides,
  }
}

function showing(picks: Partial<Selection['picks']>, ...locked: Part[]): Selection {
  return {
    picks: { opener: 'o1', context: 'c1', ask: 'a1', signoff: null, ps: null, ...picks },
    locks: { ...EMPTY_SELECTION.locks, ...Object.fromEntries(locked.map((part) => [part, true])) },
  }
}

const off = pools({ opener: pool() })

describe('lines set aside', () => {
  it('come back with their lock when the part is switched on again', () => {
    const before = showing({}, 'opener')
    const after = showing({ opener: null })
    const aside = putAside({}, before, after, off)
    expect(bringBack(after, aside, off)).toEqual(after)
    expect(bringBack(after, aside, pools())).toEqual(before)
  })

  it('come back without a lock when they had none', () => {
    const aside = putAside({}, showing({}), showing({ opener: null }), off)
    expect(bringBack(showing({ opener: null }), aside, pools())).toEqual(showing({}))
  })

  it('come back in place of the line that stood in for them', () => {
    const short = pools({ context: pool('c2') })
    const aside = putAside({}, showing({}, 'context'), showing({ context: 'c2' }), short)
    expect(bringBack(showing({ context: 'c2' }), aside, pools())).toEqual(showing({}, 'context'))
  })

  it('are still the first ones after another detail goes', () => {
    const first = putAside({}, showing({}), showing({ context: 'c2' }), pools({ context: pool('c2') }))
    const second = putAside(first, showing({ context: 'c2' }), showing({ context: null }), pools({ context: pool() }))
    expect(second.context).toEqual({ key: 'c1', locked: false, standIn: null })
  })

  it('stay away once another line was chosen or the stand-in was locked', () => {
    const short = pools({ context: pool('c2', 'c3') })
    const aside = putAside({}, showing({}), showing({ context: 'c2' }), short)
    const chosen = showing({ context: 'c3' })
    const locked = showing({ context: 'c2' }, 'context')
    expect(bringBack(chosen, aside, pools())).toEqual(chosen)
    expect(bringBack(locked, aside, pools())).toEqual(locked)
    expect(putAside(aside, chosen, chosen, short)).toEqual({})
  })

  it('are forgotten when they are back', () => {
    const aside = putAside({}, showing({}), showing({ opener: null }), off)
    expect(putAside(aside, showing({ opener: null }), showing({}), pools())).toEqual({})
  })
})
