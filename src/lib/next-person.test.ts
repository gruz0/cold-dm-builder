import { describe, expect, it } from 'vitest'
import { EMPTY_MESSAGE_FIELDS, PURPOSES } from '../content'
import { EMPTY_SELECTION, type Locks, messageLength, type Pool, type ShuffleContext } from './builder'
import { clearsDetails, detailsForNextPerson, droppedPsNotice, nextPerson } from './next-person'

function pool(...texts: string[]): Pool {
  return { candidates: texts.map((text) => ({ key: text, text })), unavailable: [], hidden: [], note: '' }
}

const PICKS = { opener: 'o1', context: 'c1', ask: 'a1', signoff: null, ps: null }

function shuffleContext({
  locks = {},
  ...overrides
}: Partial<ShuffleContext> & { locks?: Partial<Locks> } = {}): ShuffleContext {
  return {
    selection: { picks: PICKS, locks: { ...EMPTY_SELECTION.locks, ...locks } },
    pools: {
      opener: pool('o1', 'o2'),
      context: pool('c1', 'c2'),
      ask: pool('a1', 'a2'),
      signoff: pool(),
      ps: pool(),
    },
    limit: null,
    name: 'Sarah',
    signature: '',
    openerOn: true,
    signoffOn: false,
    psOn: false,
    ...overrides,
  }
}

describe('detailsForNextPerson', () => {
  it('forgets what you talked about or worked on, but keeps who you want to meet and why', () => {
    expect(
      detailsForNextPerson({
        target: 'Maria',
        reason: 'billing',
        topic: 'the merger',
        project: 'the redesign',
        highlight: 'the launch',
      }),
    ).toEqual({ target: 'Maria', reason: 'billing', topic: '', project: '', highlight: '' })
  })
})

describe('clearsDetails', () => {
  const purposeOf = (id: string) => PURPOSES.find((purpose) => purpose.id === id) as (typeof PURPOSES)[number]
  const fields = { ...EMPTY_MESSAGE_FIELDS, target: 'Maria', project: 'the redesign' }

  it('is true only when something typed for this purpose goes', () => {
    expect(clearsDetails(purposeOf('recommend'), fields)).toBe(true)
    expect(clearsDetails(purposeOf('recommend'), { ...fields, project: ' ' })).toBe(false)
  })

  it('is false for an intro, which keeps its details, and for details of another purpose', () => {
    expect(clearsDetails(purposeOf('intro'), fields)).toBe(false)
    expect(clearsDetails(purposeOf('role'), fields)).toBe(false)
  })
})

describe('nextPerson', () => {
  it('changes every part that is not locked', () => {
    const next = nextPerson(shuffleContext())
    expect(next.selection.picks).toEqual({ ...PICKS, opener: 'o2', context: 'c2', ask: 'a2' })
    expect(next.notice).toBeNull()
  })

  it('keeps a locked part, and its lock', () => {
    const next = nextPerson(shuffleContext({ locks: { ask: true } }))
    expect(next.selection.picks).toEqual({ ...PICKS, opener: 'o2', context: 'c2' })
    expect(next.selection.locks.ask).toBe(true)
  })

  it('keeps the message without a word when every part is locked', () => {
    const context = shuffleContext({ locks: { opener: true, context: true, ask: true } })
    expect(nextPerson(context)).toEqual({ selection: context.selection, notice: null, droppedPs: false })
  })

  it('is not like a message copied before the last one', () => {
    const context = shuffleContext({ recent: [{ opener: 'o2', context: 'c2', ask: 'x' }, PICKS] })
    context.pools.ask = pool('a1', 'a2', 'a3')
    context.pools.opener = pool('o1', 'o2', 'o3')
    for (let index = 0; index < 20; index += 1) {
      const { opener, context: line } = nextPerson(context, () => index / 20).selection.picks
      expect([opener, line]).toEqual(['o3', 'c2'])
    }
  })

  it('leaves room for a name as long as this one in a connection request', () => {
    // "Hi Sarah, " and " a1" leave 287 characters for the context, and "Hi, " alone would leave 293
    const tooLong = 'x'.repeat(290)
    const fits = 'y'.repeat(287)
    const context = shuffleContext({ limit: 300, openerOn: false, locks: { ask: true } })
    context.pools.context = pool('c1', tooLong, fits)
    // Without the name, the longer one would do
    expect(messageLength({ ...context, name: '' }, { ...PICKS, context: tooLong })).toBeLessThanOrEqual(300)
    for (let index = 0; index < 20; index += 1) {
      const next = nextPerson(context, () => index / 20)
      expect(next.selection.picks.context).not.toBe(tooLong)
    }
  })

  it('says so when nothing else fits, and keeps the lines', () => {
    const context = shuffleContext({ limit: 300, locks: { opener: true, ask: true } })
    context.pools.context = pool('c1', 'x'.repeat(300))
    const next = nextPerson(context)
    expect(next.selection).toEqual(context.selection)
    expect(next.notice).toMatch(/^These are the same lines as before\. No other line fits in 300 characters\./)
  })
})

describe('nextPerson with a P.S. that was chosen for the last person', () => {
  function withPs(others: string[], locks: Partial<Locks> = { ps: true }): ShuffleContext {
    const ps = pool('cats', ...others)
    ps.candidates[0].onlyWhenChosen = true
    const context = shuffleContext({ locks, psOn: true })
    return {
      ...context,
      pools: { ...context.pools, ps },
      selection: { ...context.selection, picks: { ...PICKS, ps: 'cats' } },
    }
  }

  it('takes it out, locked or not, and says so', () => {
    for (const ps of [true, false]) {
      const next = nextPerson(withPs([], { ps }))
      expect(next.selection.picks).toEqual({ opener: 'o2', context: 'c2', ask: 'a2', signoff: null, ps: null })
      expect(next.selection.locks.ps).toBe(false)
      expect(next.droppedPs).toBe(true)
      expect(droppedPsNotice(next)).toContain('taken out')
    }
  })

  it('picks one that is for everyone instead', () => {
    const next = nextPerson(withPs(['plants']))
    expect(next.selection.picks.ps).toBe('plants')
    expect(next.selection.locks.ps).toBe(false)
    expect(droppedPsNotice(next)).toContain('replaced')
  })

  it('does so when every other part is locked, without calling the lines the same', () => {
    const next = nextPerson(withPs(['plants'], { opener: true, context: true, ask: true, ps: true }))
    expect(next.selection.picks).toEqual({ ...PICKS, ps: 'plants' })
    expect(next.notice).toBeNull()
  })

  it('leaves a locked P.S. for everyone alone', () => {
    const context = withPs(['plants'])
    context.selection.picks.ps = 'plants'
    const next = nextPerson(context)
    expect(next.selection.picks.ps).toBe('plants')
    expect(next.selection.locks.ps).toBe(true)
    expect(next.droppedPs).toBe(false)
  })
})
