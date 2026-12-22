import { describe, expect, it } from 'vitest'
import { PURPOSES } from './content'
import { exampleText, PAGES, pageAt, pageFor } from './pages'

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
    expect(exampleText(pageFor('hiring'), pageFor('hiring').examples[0])).toBe(
      "Hi Sarah,\n\nI'll keep this short, because you probably get a lot of these.\n\nWe're hiring a product designer at Acme.\n\nWould you be open to a quick chat, even if you're happy where you are?\n\nBest,\nAlex",
    )
    for (const page of PAGES)
      for (const example of page.examples) expect(exampleText(page, example)).not.toMatch(/[{}]/)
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
