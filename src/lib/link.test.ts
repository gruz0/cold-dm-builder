import { afterEach, describe, expect, it, vi } from 'vitest'
import { PURPOSES } from '../content'
import { applyLink, linkTo, parseLink, takeLink } from './link'
import { DEFAULT_PROFILE } from './storage'

const [, hiring, reconnect, , followup] = PURPOSES

describe('reading a link', () => {
  it('reads every value', () => {
    expect(parseLink('#purpose=hiring&name=Sarah&talked=no&format=request')).toEqual({
      purposeId: 'hiring',
      name: 'Sarah',
      relationship: 'new',
      format: 'request',
    })
    expect(parseLink('#talked=yes&format=dm')).toEqual({ relationship: 'known', format: 'dm' })
  })

  it('knows every purpose', () => {
    for (const { id } of PURPOSES) expect(parseLink(`#purpose=${id}`)).toEqual({ purposeId: id })
  })

  it('leaves out what it does not know', () => {
    expect(parseLink('')).toEqual({})
    expect(parseLink('#')).toEqual({})
    expect(parseLink('#your-message')).toEqual({})
    expect(parseLink('#purpose=dating&talked=maybe&format=fax&role=CTO')).toEqual({})
    // Names that every object has
    expect(parseLink('#purpose=constructor&talked=constructor&format=toString')).toEqual({})
  })

  it('does not mind capitals and spaces in the choices', () => {
    expect(parseLink('#purpose=Hiring&talked=%20YES&format=DM')).toEqual({
      purposeId: 'hiring',
      relationship: 'known',
      format: 'dm',
    })
  })

  it('reads names in any alphabet, on one line', () => {
    expect(parseLink(`#name=${encodeURIComponent('Жанна Ли')}`)).toEqual({ name: 'Жанна Ли' })
    expect(parseLink('#name=Mary%20Ann')).toEqual({ name: 'Mary Ann' })
    expect(parseLink('#name=%0A%20Mary%0A%00%0AAnn%20')).toEqual({ name: 'Mary Ann' })
    expect(parseLink('#name=%20%0A')).toEqual({})
  })

  it('keeps a broken escape as text', () => {
    expect(parseLink('#name=100%')).toEqual({ name: '100%' })
  })

  it('cuts a very long name without splitting an emoji', () => {
    const { name = '' } = parseLink(`#name=${encodeURIComponent('🙂'.repeat(500))}`)
    expect(name).toBe('🙂'.repeat(60))
  })
})

describe('taking the link out of the address bar', () => {
  afterEach(() => vi.unstubAllGlobals())

  function visit(hash: string) {
    const replaceState = vi.fn()
    vi.stubGlobal('window', {
      location: { hash, pathname: '/cold-dm-builder/', search: '?utm_source=post' },
      history: { state: null, replaceState },
    })
    return replaceState
  }

  it('clears everything after the "#" and keeps the rest', () => {
    const replaceState = visit('#name=Sarah')
    expect(takeLink()).toEqual({ name: 'Sarah' })
    expect(replaceState).toHaveBeenCalledWith(null, '', '/cold-dm-builder/?utm_source=post')
  })

  it('clears a mistyped link too, because it can still hold a name', () => {
    const replaceState = visit('#nmae=Sarah')
    expect(takeLink()).toEqual({})
    expect(replaceState).toHaveBeenCalledOnce()
  })

  it('leaves a plain address alone', () => {
    const replaceState = visit('')
    expect(takeLink()).toEqual({})
    expect(replaceState).not.toHaveBeenCalled()
  })
})

describe('applying a link', () => {
  it('sets the choices and says which questions are answered', () => {
    const result = applyLink(DEFAULT_PROFILE, parseLink('#purpose=hiring&name=Sarah&talked=yes&format=request'))
    expect(result.profile).toEqual({
      ...DEFAULT_PROFILE,
      purposeId: 'hiring',
      relationship: 'known',
      format: 'request',
    })
    expect(result.answered).toEqual(['purpose', 'recipient', 'relationship'])
  })

  it('changes nothing without values', () => {
    expect(applyLink(DEFAULT_PROFILE, {})).toEqual({ profile: DEFAULT_PROFILE, answered: [] })
  })

  it('never puts the name in what is saved', () => {
    const { profile } = applyLink(DEFAULT_PROFILE, { name: 'Sarah' })
    expect(JSON.stringify(profile)).not.toContain('Sarah')
  })

  it('leaves the saved choices alone when the purpose has no use for them', () => {
    const saved = { ...DEFAULT_PROFILE, relationship: 'known', format: 'request' } as const
    const { profile } = applyLink(saved, { purposeId: 'followup', relationship: 'new', format: 'dm' })
    expect(profile).toEqual({ ...saved, purposeId: 'followup' })
  })
})

describe('making a link', () => {
  const base = 'https://example.com/app/'

  it('has the purpose and the choices', () => {
    expect(linkTo(base, hiring, 'new', 'request')).toBe(`${base}#purpose=hiring&talked=no&format=request`)
  })

  it('leaves out what the purpose already decides', () => {
    expect(linkTo(base, reconnect, 'known', 'dm')).toBe(`${base}#purpose=reconnect&format=dm`)
    expect(linkTo(base, followup, 'new', 'dm')).toBe(`${base}#purpose=followup`)
  })

  it('reads back as the same choices', () => {
    const link = linkTo(base, hiring, 'known', 'request')
    expect(parseLink(new URL(link).hash)).toEqual({ purposeId: 'hiring', relationship: 'known', format: 'request' })
  })
})
