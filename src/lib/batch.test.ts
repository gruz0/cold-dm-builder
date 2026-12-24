import { describe, expect, it } from 'vitest'
import { type Fields, PURPOSES, type PurposeId } from '../content'
import {
  type BatchRow,
  countDifferent,
  greetingChoices,
  greetRow,
  hasOtherLines,
  makeBatch,
  parseNames,
  refreshBatch,
  repeatedNames,
  repeatsRecent,
  rowMessage,
  shuffleRow,
} from './batch'
import {
  buildPools,
  countCharacters,
  EMPTY_SELECTION,
  type Locks,
  limitFor,
  MIX_PARTS,
  type Mix,
  type Part,
  type Random,
  REQUEST_LIMIT,
  reconcile,
  type Settings,
  type ShuffleContext,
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

// Repeatable, and different on every call
function seeded(seed = 1): Random {
  let state = seed
  return () => {
    state = (state * 48271) % 2147483647
    return state / 2147483647
  }
}

function contextFor(
  purposeId: PurposeId,
  overrides: Partial<Settings> = {},
  locks: Partial<Locks> = {},
): ShuffleContext {
  const purpose = PURPOSES.find((candidate) => candidate.id === purposeId) ?? PURPOSES[0]
  const settings: Settings = {
    purpose,
    relationship: 'new',
    requestFrom: 'unsure',
    format: 'dm',
    fields: FILLED,
    articleOverride: null,
    openerOn: true,
    psOn: false,
    psLines: [],
    signoffOn: true,
    signoffLines: [],
    ownLines: [],
    hiddenLines: [],
    ...overrides,
  }
  const pools = buildPools(settings)
  const { picks } = reconcile(EMPTY_SELECTION, pools, seeded(7))
  return {
    selection: { picks, locks: { ...EMPTY_SELECTION.locks, ...locks } },
    pools,
    limit: limitFor(settings.format, false),
    name: 'Somebody else',
    signature: settings.fields.signature,
    openerOn: settings.openerOn,
    signoffOn: settings.signoffOn,
    psOn: settings.psOn,
  }
}

function people(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `Person${index}`)
}

function make(names: string[], context: ShuffleContext, previous: BatchRow[] = [], random = seeded()): BatchRow[] {
  let id = previous.length
  return makeBatch(names, previous, context, () => `row-${id++}`, random)
}

function timesUsed(rows: BatchRow[], part: Part): number[] {
  const counts = new Map<string | null, number>()
  for (const { picks } of rows) counts.set(picks[part], (counts.get(picks[part]) ?? 0) + 1)
  return [...counts.values()]
}

describe('parseNames', () => {
  it('takes one name per line, or a list with commas, semicolons or tabs', () => {
    expect(parseNames('Sarah\nOmar\r\nLena')).toEqual(['Sarah', 'Omar', 'Lena'])
    expect(parseNames('Sarah, Omar;Lena\tKim')).toEqual(['Sarah', 'Omar', 'Lena', 'Kim'])
  })

  it('tidies spaces and leaves out empty ones', () => {
    expect(parseNames('  Mary   Ann ,\n\n , Omar ')).toEqual(['Mary Ann', 'Omar'])
    expect(parseNames(' \n , ')).toEqual([])
  })

  it('keeps the same name twice, because it is two people', () => {
    expect(parseNames('Sarah\nSarah')).toEqual(['Sarah', 'Sarah'])
  })
})

describe('greetingChoices', () => {
  it('offers every way to greet someone, and leaves the choice open', () => {
    expect(greetingChoices('Sarah')).toEqual(['Sarah'])
    expect(greetingChoices('Abdul Rahman')).toEqual(['Abdul', 'Rahman', 'Abdul Rahman'])
    expect(greetingChoices('Mohammed Said XYZ')).toEqual(['Mohammed', 'Mohammed Said', 'XYZ', 'Mohammed Said XYZ'])
    expect(greetingChoices('محمد سعيد')).toEqual(['محمد', 'سعيد', 'محمد سعيد'])
  })

  it('offers the last word, for a name with the family name first', () => {
    expect(greetingChoices('Nagy Anna')).toContain('Anna')
    // Never the same choice twice
    expect(greetingChoices('Ali Ali')).toEqual(['Ali', 'Ali Ali'])
  })

  it('goes from three words to the whole name when it is long', () => {
    expect(greetingChoices('Mohammed bin Rashid Al Maktoum')).toEqual([
      'Mohammed',
      'Mohammed bin',
      'Mohammed bin Rashid',
      'Maktoum',
      'Mohammed bin Rashid Al Maktoum',
    ])
  })
})

describe('repeatedNames', () => {
  it('names each one once, with where it is, and only when the whole name is the same', () => {
    const rows = make(['Mohammed Said', 'Mohammed Ali', 'sarah', 'Sarah', 'Sarah', 'Omar'], contextFor('role'))
    expect(repeatedNames(rows)).toEqual([{ name: 'sarah', numbers: [3, 4, 5] }])
  })
})

describe('makeBatch', () => {
  it('writes to each person by name, in the order given', () => {
    const context = contextFor('role')
    const rows = make(['Sarah', 'Omar', 'Al'], context)
    expect(rows.map((row) => row.name)).toEqual(['Sarah', 'Omar', 'Al'])
    for (const row of rows) {
      const message = rowMessage(row, context)
      expect(message.text.startsWith(`Hi ${row.name},`)).toBe(true)
      expect(message.complete).toBe(true)
    }
  })

  it('gives everyone another mix, down to the last one there is', () => {
    const context = contextFor('hiring')
    const { opener, context: middle, ask } = context.pools
    const total = opener.candidates.length * middle.candidates.length * ask.candidates.length
    expect(countDifferent(make(people(total), context), context.pools)).toBe(total)
    expect(countDifferent(make(people(total + 5), context), context.pools)).toBe(total)
  })

  it('spreads each line evenly', () => {
    const context = contextFor('hiring')
    const rows = make(people(10), context)
    expect(timesUsed(rows, 'ask')).toEqual([2, 2, 2, 2, 2])
    expect(timesUsed(rows, 'opener')).toEqual([2, 2, 2, 2, 2])
  })

  it('still tells mixes apart when the opener is off', () => {
    const context = contextFor('hiring', { openerOn: false })
    const total = context.pools.context.candidates.length * context.pools.ask.candidates.length
    const rows = make(people(total), context)
    expect(rows.every((row) => row.picks.opener === null)).toBe(true)
    expect(countDifferent(rows, context.pools)).toBe(total)
  })

  it('gives everyone the locked line and varies the rest', () => {
    const context = contextFor('hiring', {}, { ask: true })
    const rows = make(people(12), context)
    expect(new Set(rows.map((row) => row.picks.ask))).toEqual(new Set([context.selection.picks.ask]))
    expect(countDifferent(rows, context.pools)).toBe(12)
  })

  it('counts a repeat when the locks leave no other mix', () => {
    const context = contextFor('hiring', {}, { opener: true, context: true, ask: true })
    expect(countDifferent(make(people(3), context), context.pools)).toBe(1)
  })

  it('does not count an own line that reads like a built-in one as another message', () => {
    const plain = contextFor('hiring', {}, { opener: true, ask: true })
    // Typed with the details in it, so it is another line until they are filled in
    const text = plain.pools.context.candidates[0].text
    const context = contextFor(
      'hiring',
      { ownLines: [{ id: 'copy', purposeId: 'hiring', part: 'context', relationship: 'both', text }] },
      { opener: true, ask: true },
    )
    const { candidates } = context.pools.context
    expect(candidates).toHaveLength(plain.pools.context.candidates.length + 1)
    expect(countDifferent(make(people(candidates.length), context), context.pools)).toBe(candidates.length - 1)
  })

  it('keeps a message that was already copied, and avoids its lines for the others', () => {
    const context = contextFor('role')
    const before = make(['Sarah', 'Omar', 'Sarah'], context)
    before[0] = { ...before[0], copiedText: 'sent' }
    const after = make(['Lena', 'Sarah', 'Omar', 'Sarah'], context, before, seeded(99))
    expect(after[1]).toEqual(before[0])
    expect(after.filter((row) => row.copiedText !== null)).toHaveLength(1)
    expect(new Set(after.map((row) => row.id)).size).toBe(4)
    expect(countDifferent(after, context.pools)).toBe(4)
  })

  it('greets people as was chosen when the list is made again', () => {
    const context = contextFor('role')
    let before = make(['Mohammed Said', 'Abdul Rahman Ali'], context)
    // Nobody is shortened without a choice
    expect(before.map((row) => row.greeting)).toEqual(['Mohammed Said', 'Abdul Rahman Ali'])
    before = greetRow(before, before[0].id, 'Mohammed', context)
    before = greetRow(before, before[1].id, 'Abdul Rahman', context)
    before[1] = { ...before[1], copiedText: rowMessage(before[1], context).text }
    const after = make(['Lena', 'Abdul Rahman Ali', 'Mohammed Said', 'Mohammed Said'], context, before)
    expect(after[1]).toEqual(before[1])
    // The second one is somebody else
    expect(after.map((row) => row.greeting)).toEqual(['Lena', 'Abdul Rahman', 'Mohammed', 'Mohammed Said'])
  })

  describe('in a connection request', () => {
    const REQUEST = { format: 'request' as const }

    it('keeps every message within the limit with its own name', () => {
      const ps = { psOn: true, psLines: [{ id: 'p', text: 'I have three cats.' }] }
      const names = [...people(20), 'Maximiliana Konstantinopolsky', 'Анна 👋']
      for (const context of [
        contextFor('role', REQUEST),
        // The long name and a P.S. need the longer limit
        { ...contextFor('role', { ...REQUEST, ...ps }), limit: limitFor('request', true) },
      ]) {
        for (const row of make(names, context)) {
          expect(countCharacters(rowMessage(row, context).text)).toBeLessThanOrEqual(context.limit ?? 0)
        }
      }
    })

    it('leaves the few mixes that fit a long name to that name', () => {
      const context = contextFor('hiring', { ...REQUEST, signoffOn: false }, { opener: true, context: true })
      // Long enough that only the shortest ask fits
      const lengths = context.pools.ask.candidates
        .map((ask) => {
          const picks = { ...context.selection.picks, ask: ask.key }
          return countCharacters(rowMessage({ id: '', name: '', greeting: '', picks, copiedText: null }, context).text)
        })
        .sort((a, b) => a - b)
      const long = 'x'.repeat(REQUEST_LIMIT - lengths[0] - 1)
      const names = [...people(context.pools.ask.candidates.length - 1), long]
      for (let seed = 1; seed <= 20; seed += 1) {
        const rows = make(names, context, [], seeded(seed))
        expect(countDifferent(rows, context.pools)).toBe(names.length)
      }
    })

    it('uses the shortest lines when nothing fits', () => {
      const context = contextFor('hiring', REQUEST)
      const [row] = make(['x'.repeat(300)], context)
      const length = countCharacters(rowMessage(row, context).text)
      expect(length).toBeGreaterThan(REQUEST_LIMIT)
      for (const ask of context.pools.ask.candidates) {
        const other = { ...row, picks: { ...row.picks, ask: ask.key } }
        expect(countCharacters(rowMessage(other, context).text)).toBeGreaterThanOrEqual(length)
      }
      expect(shuffleRow([row], row.id, context)).toBeNull()
    })
  })
})

describe('refreshBatch', () => {
  it('leaves messages alone while their lines are still allowed', () => {
    const context = contextFor('role')
    const rows = make(people(5), context)
    const renamed = contextFor('role', { fields: { ...FILLED, role: 'designer' } })
    expect(refreshBatch(rows, renamed)).toEqual(rows)
  })

  it('picks new lines, all different, when the purpose changes', () => {
    const rows = make(people(8), contextFor('role'))
    const context = contextFor('services')
    const after = refreshBatch(rows, context, seeded())
    expect(after.every((row) => rowMessage(row, context).complete)).toBe(true)
    expect(countDifferent(after, context.pools)).toBe(8)
  })

  it('makes messages fit when the format becomes a connection request', () => {
    const rows = make(people(30), contextFor('role'))
    const context = contextFor('role', { format: 'request' })
    for (const row of refreshBatch(rows, context, seeded())) {
      expect(countCharacters(rowMessage(row, context).text)).toBeLessThanOrEqual(REQUEST_LIMIT)
    }
  })
})

describe('greetRow', () => {
  it('changes the greeting and nothing else', () => {
    const context = contextFor('role')
    const rows = make(['Mohammed Said XYZ', 'Omar'], context)
    const after = greetRow(rows, rows[0].id, 'Mohammed Said', context)
    expect(after).toEqual([{ ...rows[0], greeting: 'Mohammed Said' }, rows[1]])
    expect(rowMessage(after[0], context).text.startsWith('Hi Mohammed Said,')).toBe(true)
  })

  it('picks lines that fit when a longer greeting puts a connection request over the limit', () => {
    const context = contextFor('role', { format: 'request' })
    const name = `Mohammed ${'x'.repeat(20)}`
    let rows = make([name, 'Omar'], context)
    rows = greetRow(rows, rows[0].id, 'Mohammed', context)
    // The longest lines that fit the short greeting
    const { opener, context: middle, ask } = context.pools
    const mixes = opener.candidates.flatMap((a) =>
      middle.candidates.flatMap((b) =>
        ask.candidates.map((c) => ({
          ...rows[0],
          picks: { ...rows[0].picks, opener: a.key, context: b.key, ask: c.key },
        })),
      ),
    )
    const lengthOf = (row: BatchRow) => countCharacters(rowMessage(row, context).text)
    const longest = mixes.filter((row) => lengthOf(row) <= REQUEST_LIMIT).sort((a, b) => lengthOf(b) - lengthOf(a))[0]
    const before = [longest, rows[1]]
    expect(lengthOf({ ...longest, greeting: name })).toBeGreaterThan(REQUEST_LIMIT)
    const after = greetRow(before, longest.id, name, context, seeded())
    expect(after[0].greeting).toBe(name)
    expect(lengthOf(after[0])).toBeLessThanOrEqual(REQUEST_LIMIT)
    expect(hasOtherLines(before, after)).toBe(true)
    expect(after[1]).toEqual(before[1])
  })

  it('uses the shortest lines when nothing fits the longer greeting, and fits again after going back', () => {
    const context = contextFor('role', { format: 'request' })
    const name = `Mohammed ${'x'.repeat(100)}`
    const lengthOf = (row: BatchRow) => countCharacters(rowMessage(row, context).text)
    const [full] = make([name], context)
    expect(lengthOf(full)).toBeGreaterThan(REQUEST_LIMIT)
    const [short] = greetRow([full], full.id, 'Mohammed', context)
    expect(lengthOf(short)).toBeLessThanOrEqual(REQUEST_LIMIT)
    const [again] = greetRow([short], full.id, name, context)
    expect(lengthOf(again)).toBe(lengthOf(full))
  })

  describe('after a longer greeting left no room for the lines', () => {
    const context = contextFor('role', { format: 'request' })
    const longer = `Mohammed ${'x'.repeat(30)}`
    const name = `${longer} ${'x'.repeat(100)}`
    const greeted = greetRow(make([name, 'Omar'], context), 'row-0', 'Mohammed', context, seeded())
    // Other than the shortest lines, which it got with the whole name
    const [start, omar] = shuffleRow(greeted, 'row-0', context, seeded(3)) ?? greeted
    const greet = (rows: BatchRow[], greeting: string) => greetRow(rows, start.id, greeting, context, seeded(5))
    const long = greet([start, omar], name)

    it('puts them back with a greeting that has room, however many were tried', () => {
      expect(long[0].picks).not.toEqual(start.picks)
      expect(greet(long, 'Mohammed')).toEqual([start, omar])
      expect(greet(greet(long, longer), 'Mohammed')[0].picks).toEqual(start.picks)
    })

    it('keeps the lines from a shuffle instead', () => {
      const shorter = greet([start, omar], longer)
      expect(shorter[0].replaced).toEqual(start.picks)
      const shuffled = shuffleRow(shorter, start.id, context, seeded(9))
      if (!shuffled) throw new Error('Nothing to shuffle')
      expect(greet(shuffled, 'Mohammed')[0].picks).toEqual(shuffled[0].picks)
    })

    it('does not put back lines that somebody else has by now', () => {
      const taken = [long[0], { ...omar, picks: start.picks }]
      expect(countDifferent(greet(taken, 'Mohammed'), context.pools)).toBe(2)
    })
  })
})

describe('hasOtherLines', () => {
  const recommend = (fields: Partial<Fields> = {}) => contextFor('recommend', { fields: { ...FILLED, ...fields } })

  it('says no while everyone keeps their lines, even when the details in them change', () => {
    const rows = make(people(5), recommend())
    expect(hasOtherLines(rows, refreshBatch(rows, recommend({ project: 'the merger' })))).toBe(false)
  })

  it('says yes when a detail that someone’s line needs is cleared', () => {
    const rows = make(people(8), recommend())
    expect(rows.some((row) => row.picks.context?.includes('{project}'))).toBe(true)
    expect(hasOtherLines(rows, refreshBatch(rows, recommend({ project: '' }), seeded()))).toBe(true)
  })

  it('does not count people who were not on the list before', () => {
    expect(hasOtherLines([], make(people(3), recommend()))).toBe(false)
  })
})

describe('shuffleRow', () => {
  it('changes one person to a mix nobody else has', () => {
    const context = contextFor('hiring')
    let rows = make(people(10), context)
    const random = seeded(3)
    for (let round = 0; round < 50; round += 1) {
      const next = shuffleRow(rows, rows[4].id, context, random)
      if (!next) throw new Error('Nothing to shuffle')
      expect(next[4].picks).not.toEqual(rows[4].picks)
      expect(next.filter((_, index) => index !== 4)).toEqual(rows.filter((_, index) => index !== 4))
      expect(countDifferent(next, context.pools)).toBe(10)
      rows = next
    }
  })

  it('changes only the sign-off when everything else is locked', () => {
    const context = contextFor('hiring', {}, { opener: true, context: true, ask: true })
    const rows = make(['Sarah'], context)
    const next = shuffleRow(rows, rows[0].id, context, seeded())
    expect(next?.[0].picks.signoff).not.toBe(rows[0].picks.signoff)
    expect({ ...next?.[0].picks, signoff: null }).toEqual({ ...rows[0].picks, signoff: null })
  })

  it('says when there is nothing to change to', () => {
    const context = contextFor('hiring', { signoffOn: false }, { opener: true, context: true, ask: true })
    const rows = make(['Sarah'], context)
    expect(shuffleRow(rows, rows[0].id, context)).toBeNull()
    expect(shuffleRow(rows, 'gone', context)).toBeNull()
  })
})

describe('staying away from recent messages', () => {
  const linesInCommon = (row: BatchRow, recent: Mix[]) =>
    Math.max(...recent.map((mix) => MIX_PARTS.filter((part) => mix[part] === row.picks[part]).length))
  // A list of ten that was copied before
  const copiedBefore = (context: ShuffleContext, seed: number) =>
    make(people(10), context, [], seeded(seed)).map((row) => row.picks)

  it('never makes a recent message again while there is another mix, for any purpose', () => {
    for (const purpose of PURPOSES) {
      const relationship = purpose.relationship ?? 'new'
      for (const format of purpose.format ? [purpose.format] : (['dm', 'request'] as const)) {
        const plain = contextFor(purpose.id, { relationship, format })
        for (let seed = 1; seed <= 5; seed += 1) {
          const recent = copiedBefore(plain, seed)
          const context = { ...plain, recent }
          const rows = make(people(10), context, [], seeded(seed + 100))
          expect(rows.filter((row) => linesInCommon(row, recent) === 3)).toEqual([])
          expect(countDifferent(rows, context.pools)).toBe(10)
        }
      }
    }
  })

  it('has one line at most in common with them when enough such mixes are left', () => {
    const plain = contextFor('role')
    const recent = copiedBefore(plain, 1)
    const rows = make(people(10), { ...plain, recent }, [], seeded(2))
    for (const row of rows) expect(linesInCommon(row, recent)).toBeLessThanOrEqual(1)
  })

  it('repeats a recent message before giving two people on the list the same one', () => {
    const plain = contextFor('hiring', {}, { opener: true, context: true })
    const asks = plain.pools.ask.candidates
    const recent = [plain.selection.picks]
    const context = { ...plain, recent }
    const rows = make(people(asks.length), context)
    expect(countDifferent(rows, context.pools)).toBe(asks.length)
    expect(rows.filter((row) => repeatsRecent(row, context))).toHaveLength(1)
    // With one person less there is no need to
    const fewer = make(people(asks.length - 1), context)
    expect(fewer.filter((row) => repeatsRecent(row, context))).toEqual([])
  })

  it('compares the finished text, so an own line that reads like a copied one counts as it', () => {
    const plain = contextFor('hiring', {}, { opener: true, ask: true })
    const text = plain.pools.context.candidates[0].text
    const context = contextFor(
      'hiring',
      { ownLines: [{ id: 'copy', purposeId: 'hiring', part: 'context', relationship: 'both', text }] },
      { opener: true, ask: true },
    )
    const { picks } = context.selection
    const recent = [{ ...picks, context: context.pools.context.candidates[0].key }]
    const row: BatchRow = {
      id: 'r',
      name: 'Sarah',
      greeting: 'Sarah',
      picks: { ...picks, context: 'own:copy' },
      copiedText: null,
    }
    expect(repeatsRecent(row, { ...context, recent })).toBe(true)
    const others = context.pools.context.candidates.length - 2
    for (const made of make(people(others), { ...context, recent })) {
      expect(repeatsRecent(made, { ...context, recent })).toBe(false)
    }
  })

  it('says so when a message is one of them, but not for the person it was copied for', () => {
    const plain = contextFor('hiring', {}, { opener: true, context: true, ask: true })
    const [row] = make(['Sarah'], plain)
    expect(repeatsRecent(row, plain)).toBe(false)
    const context = { ...plain, recent: [row.picks] }
    expect(repeatsRecent(row, context)).toBe(true)
    expect(repeatsRecent({ ...row, copiedText: 'sent' }, context)).toBe(false)
    expect(repeatsRecent(row, { ...plain, recent: [{ ...row.picks, ask: null }] })).toBe(false)
  })

  it('leaves the messages on the list alone when one is copied', () => {
    const context = contextFor('role')
    const rows = make(people(5), context)
    expect(refreshBatch(rows, { ...context, recent: rows.map((row) => row.picks) })).toEqual(rows)
  })

  it('shuffles one person without going round a few messages, and never to a recent one', () => {
    for (const purposeId of ['hiring', 'services'] as const) {
      const plain = contextFor(purposeId)
      const recent = copiedBefore(plain, 4)
      const context = { ...plain, recent }
      const random = seeded(5)
      let rows = make(people(10), context, [], random)
      const seen = new Set<string>()
      for (let round = 0; round < 40; round += 1) {
        rows = shuffleRow(rows, rows[0].id, context, random) ?? rows
        expect(linesInCommon(rows[0], recent)).toBeLessThan(3)
        expect(countDifferent(rows, context.pools)).toBe(10)
        seen.add(JSON.stringify(MIX_PARTS.map((part) => rows[0].picks[part])))
      }
      expect(seen.size).toBeGreaterThanOrEqual(6)
    }
  })
})

describe('hidden lines', () => {
  it('reach nobody on the list, and leave it when they are hidden later', () => {
    const { ask } = PURPOSES[0]
    const names = Array.from({ length: 40 }, (_, index) => `Person ${index}`)
    let count = 0
    const rows = makeBatch(names, [], contextFor('role'), () => `r${count++}`, seeded())
    const hidden = ask[0].text
    expect(rows.some((row) => row.picks.ask === hidden)).toBe(true)

    const without = contextFor('role', { hiddenLines: [hidden] })
    const refreshed = refreshBatch(rows, without, seeded())
    expect(refreshed.some((row) => row.picks.ask === hidden)).toBe(false)
    expect(refreshed.every((row) => rowMessage(row, without).complete)).toBe(true)
  })
})

describe('a P.S. that is only used when chosen', () => {
  const CATS = { id: 'cats', text: 'I like cats.', onlyWhenChosen: true }
  const PLANTS = { id: 'plants', text: 'I like plants.' }

  function chosenFor(psLines: Settings['psLines']): ShuffleContext {
    const context = contextFor('role', { psOn: true, psLines }, { ps: true })
    return { ...context, selection: { ...context.selection, picks: { ...context.selection.picks, ps: 'cats' } } }
  }

  it('goes to nobody on the list, even when it is locked', () => {
    const context = chosenFor([CATS])
    const rows = make(people(10), context)
    expect(rows.every((row) => row.picks.ps === null)).toBe(true)
    expect(rows.every((row) => rowMessage(row, context).complete)).toBe(true)
    expect(shuffleRow(rows, rows[0].id, context, seeded())?.[0].picks.ps).toBeNull()
    // Nothing changed, so nobody gets other lines
    expect(refreshBatch(rows, context)).toEqual(rows)
  })

  it('leaves the others to pick from', () => {
    const rows = make(people(10), chosenFor([CATS, PLANTS]))
    expect(rows.every((row) => row.picks.ps === 'plants')).toBe(true)
  })

  it('is replaced for those who had it before it was marked', () => {
    const before = make(
      people(3),
      contextFor('role', { psOn: true, psLines: [{ ...CATS, onlyWhenChosen: undefined }] }),
    )
    expect(before.every((row) => row.picks.ps === 'cats')).toBe(true)
    const after = refreshBatch(before, contextFor('role', { psOn: true, psLines: [CATS] }), seeded())
    expect(after.every((row) => row.picks.ps === null)).toBe(true)
  })
})
