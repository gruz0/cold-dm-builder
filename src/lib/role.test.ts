import { describe, expect, it } from 'vitest'
import { EMPTY_MESSAGE_FIELDS, PURPOSES, type PurposeId } from '../content'
import { buildPools } from './builder'
import { articleOverrideFor, fieldsFor, withDetail, withOtherArticle } from './role'
import { DEFAULT_PROFILE, type Profile } from './storage'

const as = (profile: Profile, purposeId: PurposeId): Profile => ({ ...profile, purposeId })
const roleIn = (profile: Profile) => fieldsFor(profile, EMPTY_MESSAGE_FIELDS).role

// The context lines the message could have, filled in
function contextLines(profile: Profile): string[] {
  const purpose = PURPOSES.find(({ id }) => id === profile.purposeId) ?? PURPOSES[0]
  return buildPools({
    ...profile,
    purpose,
    fields: fieldsFor(profile, EMPTY_MESSAGE_FIELDS),
    articleOverride: articleOverrideFor(profile),
    psLines: [],
    signoffLines: [],
    ownLines: [],
    hiddenLines: [],
  }).context.candidates.map(({ text }) => text)
}

describe('the role for each purpose', () => {
  const looking = withDetail(as(DEFAULT_PROFILE, 'role'), 'role', 'founding engineer')
  const both = withDetail(as(looking, 'hiring'), 'role', 'product designer')

  it('starts empty for hiring when only the role they are looking for is known', () => {
    expect(roleIn(as(looking, 'hiring'))).toBe('')
  })

  it('stays when the other one is typed', () => {
    expect(roleIn(as(both, 'role'))).toBe('founding engineer')
    expect(roleIn(as(both, 'hiring'))).toBe('product designer')
  })

  it('is the only one that gets into the message', () => {
    const hiring = contextLines(withDetail(as(both, 'hiring'), 'company', 'Acme'))
    expect(hiring).toContain("We're hiring a product designer at Acme.")
    expect(hiring.join()).not.toContain('founding engineer')
    const role = contextLines(as(both, 'role'))
    expect(role).toContain("I'm looking for my next role as a founding engineer.")
    expect(role.join()).not.toContain('product designer')
  })

  it('leaves the other details shared', () => {
    const named = withDetail(as(both, 'hiring'), 'signature', 'Alex')
    expect(fieldsFor(as(named, 'role'), EMPTY_MESSAGE_FIELDS).signature).toBe('Alex')
  })

  it('has its own a/an, so correcting one leaves the other', () => {
    let profile = withDetail(as(DEFAULT_PROFILE, 'role'), 'role', 'UX designer')
    profile = withOtherArticle(profile)
    profile = withDetail(as(profile, 'hiring'), 'role', 'MBA intern')
    profile = withOtherArticle(profile)
    expect(articleOverrideFor(as(profile, 'role'))).toEqual({ word: 'ux', article: 'a' })
    expect(articleOverrideFor(as(profile, 'hiring'))).toEqual({ word: 'mba', article: 'an' })
  })
})
