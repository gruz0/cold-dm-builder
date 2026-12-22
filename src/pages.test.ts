import { describe, expect, it } from 'vitest'
import { PURPOSES } from './content'
import { PAGES, pageAt, pageExamples, pageFor, pageLines } from './pages'

const BASE = '/cold-dm-builder/'

describe('the pages', () => {
  it('has one for every purpose, in the same order and with the same name', () => {
    expect(PAGES.map(({ purposeId, label }) => [purposeId, label])).toEqual(
      PURPOSES.map(({ id, label }) => [id, label]),
    )
  })

  // People have shared these. A changed one is a dead link, because GitHub Pages has no redirects.
  it('keeps its addresses', () => {
    expect(PAGES.map((page) => page.slug)).toEqual([
      'looking-for-a-role',
      'hiring',
      'reconnecting',
      'offering-services',
      'following-up',
      'just-connected',
      'asking-for-an-intro',
      'thank-you-after-interview',
    ])
  })

  it('has its own words on every page', () => {
    for (const key of ['title', 'description', 'heading', 'intro'] as const) {
      expect(new Set(PAGES.map((page) => page[key])).size, key).toBe(PAGES.length)
    }
  })

  it('shows examples the builder can really make', () => {
    for (const page of PAGES) {
      const purpose = PURPOSES.find(({ id }) => id === page.purposeId)
      expect(page.examples, page.slug).toHaveLength(2)
      for (const { relationship, opener, context, ask } of page.examples) {
        if (purpose?.relationship) expect(relationship, page.slug).toBe(purpose.relationship)
        const usable = (lines: { text: string; only?: string }[] = []) =>
          lines.filter((line) => !line.only || line.only === relationship).map((line) => line.text)
        expect(usable(purpose?.openers[relationship])).toContain(opener)
        expect(usable(purpose?.context)).toContain(context)
        expect(usable(purpose?.ask)).toContain(ask)
      }
    }
  })

  it('writes an example out in full', () => {
    expect(pageExamples(pageFor('hiring'))[0].text).toBe(
      "Hi Sarah,\n\nI'll keep this short, because you probably get a lot of these.\n\nWe're hiring a product designer at Acme.\n\nWould you be open to a quick chat, even if you're happy where you are?\n\nBest,\nAlex",
    )
    for (const page of PAGES) for (const { text } of pageExamples(page)) expect(text).not.toMatch(/[{}]/)
  })
})

describe('the lines on a page', () => {
  it('has every line of the purpose, with the details filled in', () => {
    for (const page of PAGES) {
      const purpose = PURPOSES.find(({ id }) => id === page.purposeId) ?? PURPOSES[0]
      const all = [...purpose.openers.new, ...purpose.openers.known, ...purpose.context, ...purpose.ask]
      const shown = pageLines(page).flatMap(({ lines }) => lines.map(({ text }) => text))
      expect(shown, page.slug).toHaveLength(all.length)
      for (const text of shown) expect(text).not.toMatch(/[{}]/)
      // The lines with nothing to fill in are shown exactly as they are
      expect(shown).toEqual(expect.arrayContaining(all.map(({ text }) => text).filter((text) => !text.includes('{'))))
    }
    expect(pageLines(pageFor('hiring'))[2].lines[0].text).toBe("We're hiring a product designer at Acme.")
  })

  it('splits the openers only when the purpose has both kinds', () => {
    const titles = (id: Parameters<typeof pageFor>[0]) => pageLines(pageFor(id)).map(({ title }) => title)
    expect(titles('role')).toEqual(['Openers: never talked', 'Openers: talked before', 'Context lines', 'Asks'])
    expect(titles('reconnect')).toEqual(['Openers', 'Context lines', 'Asks'])
    expect(titles('followup')).toEqual(['Openers', 'Context lines', 'Asks'])
  })

  it('says when a line cannot always be used', () => {
    const noteOf = (id: Parameters<typeof pageFor>[0], start: string) =>
      pageLines(pageFor(id))
        .flatMap(({ lines }) => lines)
        .find(({ text }) => text.startsWith(start))?.note
    expect(noteOf('role', "we're connected here")).toBe('Direct messages only')
    expect(noteOf('role', "I'm back on the market")).toBe('Talked before only')
    expect(noteOf('role', "we've never spoken")).toBeNull()
    // Every message of this purpose is a direct one
    expect(noteOf('connected', 'good to be connected')).toBeNull()
  })
})

describe('finding the page at an address', () => {
  it('knows every page, with or without the slash at the end', () => {
    for (const page of PAGES) {
      expect(pageAt(`${BASE}${page.slug}/`, BASE)).toBe(page)
      expect(pageAt(`${BASE}${page.slug}`, BASE)).toBe(page)
      expect(pageAt(`${BASE}${page.slug}/index.html`, BASE)).toBe(page)
      expect(pageAt(`/${page.slug}/`, '/')).toBe(page)
    }
  })

  it('takes anything else for the home page', () => {
    for (const path of [BASE, `${BASE}index.html`, `${BASE}dating/`, `${BASE}hiring/more/`, '/hiring/', '/']) {
      expect(pageAt(path, BASE), path).toBeNull()
    }
  })
})
