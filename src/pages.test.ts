import { describe, expect, it } from 'vitest'
import readme from '../README.md?raw'
import { type Line, PURPOSES } from './content'
import { countCharacters, REQUEST_LIMIT } from './lib/builder'
import { ALL_PAGES, HOME, PAGES, pageAt, pageExamples, pageFits, pageFor, pageLines, REQUEST_PAGE } from './pages'

const BASE = '/cold-dm-builder/'

describe('the pages', () => {
  it('has one for every purpose, in the same order and with the same name', () => {
    expect(PAGES.map(({ purposeId, label }) => [purposeId, label])).toEqual(
      PURPOSES.map(({ id, label }) => [id, label]),
    )
  })

  // People have shared these. A changed one is a dead link, because GitHub Pages has no redirects.
  it('keeps its addresses', () => {
    expect(ALL_PAGES.map((page) => page.slug)).toEqual([
      'looking-for-a-role',
      'hiring',
      'reconnecting',
      'offering-services',
      'following-up',
      'just-connected',
      'asking-for-an-intro',
      'thank-you-after-interview',
      'asking-for-a-recommendation',
      'connection-request',
    ])
  })

  it('has its own words on every page', () => {
    for (const key of ['title', 'description', 'heading', 'intro'] as const) {
      expect(new Set(ALL_PAGES.map((page) => page[key])).size, key).toBe(ALL_PAGES.length)
    }
  })

  it('shows examples the builder can really make', () => {
    for (const page of PAGES) {
      const purpose = PURPOSES.find(({ id }) => id === page.purposeId)
      expect(page.examples, page.slug).toHaveLength(2)
      for (const { relationship, requestFrom, opener, context, ask } of page.examples) {
        if (purpose?.relationship) expect(relationship, page.slug).toBe(purpose.relationship)
        const usable = (lines: Line[] = []) =>
          lines
            .filter((line) => !line.only || line.only === relationship)
            .filter((line) => !line.requestFrom || line.requestFrom === requestFrom)
            .map((line) => line.text)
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

describe('the home page', () => {
  it('gives the number of messages that the README gives, which is checked against the lines', () => {
    const total = readme.match(/\*\*([\d,]+) different direct messages\*\*/)?.[1]
    expect(total).toBeDefined()
    expect(HOME.questions.map(({ text }) => text).join(' ')).toContain(`${total} different messages`)
  })
})

describe('the page for connection requests', () => {
  const requests = PURPOSES.filter(({ format }) => format !== 'dm')

  it('has two examples for every purpose that can be one, and none for the others', () => {
    expect(REQUEST_PAGE.examples.map(({ purposeId }) => purposeId)).toEqual(requests.flatMap(({ id }) => [id, id]))
  })

  it('shows both relationships when the purpose has both', () => {
    for (const { id, relationship } of requests) {
      const shown = REQUEST_PAGE.examples.filter(({ purposeId }) => purposeId === id).map((lines) => lines.relationship)
      expect(shown, id).toEqual(relationship ? [relationship, relationship] : ['new', 'known'])
    }
  })

  it('has examples that use lines a connection request can have', () => {
    for (const { purposeId, relationship, opener, context, ask } of REQUEST_PAGE.examples) {
      const purpose = PURPOSES.find(({ id }) => id === purposeId)
      const usable = (lines: { text: string; only?: string; dmOnly?: boolean }[] = []) =>
        lines.filter((line) => !line.dmOnly && (!line.only || line.only === relationship)).map((line) => line.text)
      expect(usable(purpose?.openers[relationship])).toContain(opener)
      expect(usable(purpose?.context)).toContain(context)
      expect(usable(purpose?.ask)).toContain(ask)
    }
  })

  it('has examples that fit without Premium, each a different whole message', () => {
    const texts = pageExamples(REQUEST_PAGE).map(({ text }) => text)
    for (const text of texts) {
      expect(countCharacters(text), text).toBeLessThanOrEqual(REQUEST_LIMIT)
      expect(text).not.toMatch(/[{}]/)
    }
    expect(new Set(texts).size).toBe(texts.length)
  })
})

describe('whether a page still fits', () => {
  it('is about the purpose on a purpose’s page, whatever the format', () => {
    expect(pageFits(pageFor('hiring'), 'hiring', 'dm', false)).toBe(true)
    expect(pageFits(pageFor('hiring'), 'hiring', 'request', false)).toBe(true)
    expect(pageFits(pageFor('hiring'), 'role', 'dm', true)).toBe(false)
  })

  it('is about the format on the page for connection requests, whatever the purpose', () => {
    expect(pageFits(REQUEST_PAGE, 'role', 'request', false)).toBe(true)
    expect(pageFits(REQUEST_PAGE, 'intro', 'request', false)).toBe(true)
    expect(pageFits(REQUEST_PAGE, 'role', 'dm', false)).toBe(false)
  })

  it('waits for the answer while the purpose is being asked', () => {
    expect(pageFits(REQUEST_PAGE, 'followup', 'dm', true)).toBe(true)
    expect(pageFits(REQUEST_PAGE, 'followup', 'dm', false)).toBe(false)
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
    expect(noteOf('connected', 'thanks for accepting')).toBe('Only if you sent the request')
    expect(noteOf('connected', 'What brought you')).toBe('Only if they sent the request')
  })
})

describe('finding the page at an address', () => {
  it('knows every page, with or without the slash at the end', () => {
    for (const page of ALL_PAGES) {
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
