import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PURPOSES } from '../content'
import { EMPTY_SELECTION, type Part, type Picks } from '../lib/builder'
import { type LinkValues, linkOnPage } from '../lib/link'
import type { SetAside } from '../lib/set-aside'
import { DEFAULT_PROFILE, type Profile, saveMessage, saveOwnLines, saveProfile, saveSent } from '../lib/storage'
import { PAGES, type Page, REQUEST_PAGE } from '../pages'
import { ColdDmBuilder } from './cold-dm-builder'

function memoryStorage() {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage())
  vi.stubGlobal('sessionStorage', memoryStorage())
  vi.stubGlobal('window', { location: { origin: 'https://example.com' } })
  // Without a saved message the first line of every list is picked, so the last ones can only come from the saved one
  vi.spyOn(Math, 'random').mockReturnValue(0)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const PROFILE: Profile = {
  ...DEFAULT_PROFILE,
  fields: { ...DEFAULT_PROFILE.fields, role: 'designer', companyType: 'a studio', signature: 'Alex' },
  setupDone: true,
}

const PICKS: Picks = {
  opener: 'a short message felt better than another application form.',
  context: "I'm on the lookout for {a:role} role at {company_type}.",
  ask: null,
  signoff: 'Cheers,',
  ps: null,
}

function save(picks: Partial<Picks>, { locked = [] as Part[], setAside = {} as SetAside, copied = false } = {}) {
  const locks = { ...EMPTY_SELECTION.locks, ...Object.fromEntries(locked.map((part) => [part, true])) }
  saveMessage({ selection: { picks: { ...PICKS, ...picks }, locks }, setAside, copied })
}

// What the page shows when it opens
function open({ link = {}, page = null }: { link?: LinkValues; page?: Page | null } = {}) {
  const html = renderToStaticMarkup(
    createElement(ColdDmBuilder, {
      link: linkOnPage(link, page),
      page,
      fromHash: Object.keys(link).length > 0,
      onLeavePage: () => {},
    }),
  )
  const preview = html.slice(html.indexOf('id="message-preview"'), html.indexOf('data-pointer-hint'))
  const nextPerson = html.match(/<button[^>]*aria-label="Next person"[^>]*>/)?.[0] ?? ''
  return {
    html,
    preview: preview.replace(/&#x27;/g, "'"),
    canMoveOn: nextPerson.includes('aria-disabled="false"'),
    repeated: html.includes('You copied a message with these lines recently'),
  }
}

describe('opening the page again in the same tab', () => {
  it('shows the message that was there', () => {
    saveProfile(PROFILE)
    expect(open().preview).not.toContain(PICKS.opener)
    save({})
    const { preview } = open()
    expect(preview).toContain(PICKS.opener)
    expect(preview).toContain("I'm on the lookout for a designer role at a studio.")
    expect(preview).toContain('Cheers,')
  })

  it('keeps the locks', () => {
    saveProfile(PROFILE)
    save({})
    const unlocked = open().html.split('aria-pressed="true"').length
    save({}, { locked: ['opener', 'context'] })
    expect(open().html.split('aria-pressed="true"').length).toBe(unlocked + 2)
  })

  it('keeps an own line, unless it was deleted in another tab', () => {
    saveProfile(PROFILE)
    save({ opener: 'own:1' })
    saveOwnLines([{ id: '1', purposeId: 'role', part: 'opener', relationship: 'new', text: 'hello from me.' }])
    expect(open().preview).toContain('hello from me.')
    saveOwnLines([])
    const { preview } = open()
    expect(preview).not.toContain('hello from me.')
    expect(preview).toContain('Cheers,')
  })

  it('asks the first questions when they were not answered, whatever was saved', () => {
    save({})
    expect(open().html).not.toContain('id="message-preview"')
  })

  it('shows the lines on the page of the same purpose, and others on another one', () => {
    saveProfile(PROFILE)
    save({})
    const pageOf = (id: string) => PAGES.find(({ purposeId }) => purposeId === id) ?? null
    expect(open({ page: pageOf('role') }).preview).toContain(PICKS.opener)
    expect(open({ page: pageOf('hiring') }).preview).not.toContain('on the lookout')
  })

  it('takes a line for direct messages only out on the page for connection requests', () => {
    saveProfile(PROFILE)
    const dmOnly = "we're connected here but have never actually talked."
    save({ opener: dmOnly })
    expect(open().preview).toContain(dmOnly)
    expect(open({ page: REQUEST_PAGE }).preview).not.toContain(dmOnly)
  })
})

describe('opening the page again after copying', () => {
  // The message on screen, as the list of copied messages has it
  function copyShown() {
    const text = PURPOSES.find(({ id }) => id === 'role')?.ask.at(-1)?.text ?? ''
    save({ ask: text }, { copied: true })
    saveSent([
      {
        id: '1',
        date: '2026-12-24',
        purposeId: 'role',
        relationship: 'new',
        format: 'dm',
        lines: { opener: PICKS.opener ?? '', context: PICKS.context ?? '', ask: text },
        replied: false,
      },
    ])
    return text
  }

  it('can go on to the next person, and does not warn about the message that was just copied', () => {
    saveProfile(PROFILE)
    const ask = copyShown()
    const { preview, canMoveOn, repeated } = open()
    expect(preview).toContain(ask)
    expect(canMoveOn).toBe(true)
    expect(repeated).toBe(false)
  })

  it('does warn when it was not copied for this person', () => {
    saveProfile(PROFILE)
    const ask = copyShown()
    save({ ask })
    const { canMoveOn, repeated } = open()
    expect(canMoveOn).toBe(false)
    expect(repeated).toBe(true)
  })

  it('starts another message for a link, which is for someone else', () => {
    saveProfile(PROFILE)
    copyShown()
    const { preview, canMoveOn } = open({ link: { name: 'Bob' } })
    expect(preview).toContain('Hi Bob,')
    expect(preview).not.toContain(PICKS.opener)
    expect(preview).not.toContain('on the lookout')
    expect(canMoveOn).toBe(false)
  })
})

describe('a line with a detail that is never saved', () => {
  it('makes room for another one, because the detail is gone', () => {
    saveProfile({ ...PROFILE, purposeId: 'thanks', relationship: 'known' })
    const thanks = PURPOSES.find(({ id }) => id === 'thanks')
    const line = thanks?.context.find(({ text }) => text.includes('{topic}'))?.text ?? ''
    expect(line).not.toBe('')
    save({ context: line }, { locked: ['context'] })
    const { preview } = open()
    expect(preview).not.toContain('{topic}')
    expect(preview).not.toContain(line.split('{')[0])
  })
})
