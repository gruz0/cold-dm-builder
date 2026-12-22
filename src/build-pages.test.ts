import { describe, expect, it } from 'vitest'
import template from '../index.html?raw'
import { renderAt, renderFiles } from './build-pages'
import { ALL_PAGES, HOME, PAGES, pageExamples, pageLines, REQUEST_PAGE } from './pages'

const BASE = '/cold-dm-builder/'
const SITE = 'https://gruz0.github.io/cold-dm-builder/'
const files = renderFiles(template, BASE)

describe('the built pages', () => {
  it('has the home page, every other page and a sitemap that lists them all', () => {
    expect(Object.keys(files)).toEqual([
      'index.html',
      ...ALL_PAGES.map(({ slug }) => `${slug}/index.html`),
      'sitemap.xml',
    ])
    const listed = Array.from(files['sitemap.xml'].matchAll(/<loc>([^<]*)<\/loc>/g), (match) => match[1])
    expect(listed).toEqual([SITE, ...ALL_PAGES.map(({ slug }) => `${SITE}${slug}/`)])
  })

  it('gives each page its own title, address and preview, and nothing of the home page', () => {
    for (const page of ALL_PAGES) {
      const html = files[`${page.slug}/index.html`]
      const head = html.slice(0, html.indexOf('</head>'))
      expect(head).toContain(`<title>${page.title}</title>`)
      expect(head).toContain(`<link rel="canonical" href="${SITE}${page.slug}/" />`)
      expect(head).toContain(`<meta property="og:url" content="${SITE}${page.slug}/" />`)
      expect(head.split(`content="${page.title}"`)).toHaveLength(3)
      expect(head.split(`content="${page.description}"`)).toHaveLength(4)
      expect(head.split(`content="${SITE}og/${page.slug}.png"`)).toHaveLength(3)
      expect(head).not.toContain(HOME.title)
      expect(head).not.toContain('og-image.png')
    }
  })

  it('puts the heading, the examples and links to every page in the HTML', () => {
    for (const page of ALL_PAGES) {
      const html = files[`${page.slug}/index.html`]
      expect(html).toContain(`${page.heading}</h1>`)
      expect(html.match(/Hi Sarah,/g)).toHaveLength(page.examples.length)
      for (const { slug } of ALL_PAGES) expect(html).toContain(`href="${BASE}${slug}/"`)
    }
  })

  it('lists every line of the purpose in the HTML', () => {
    for (const page of PAGES) {
      const html = files[`${page.slug}/index.html`]
      const list = html.slice(
        html.indexOf('id="all-lines"'),
        html.indexOf('</section>', html.indexOf('id="all-lines"')),
      )
      const count = pageLines(page).reduce((total, { lines }) => total + lines.length, 0)
      expect(list.match(/<li/g), page.slug).toHaveLength(count)
      // It leads back to the question, which cannot be used before the app starts
      expect(list).toMatch(/<div inert=""><button[^>]*>.*Write my message<\/button>/)
    }
    expect(files['index.html']).not.toContain('id="all-lines"')
  })

  it('shows the count of every connection request, and asks only for a purpose that can be one', () => {
    const html = files[`${REQUEST_PAGE.slug}/index.html`]
    for (const { text } of pageExamples(REQUEST_PAGE)) expect(html).toContain(`${Array.from(text).length} / 200`)
    expect(html).toContain('What do you want to do?')
    expect(html).toContain('For freelancers and consultants writing to potential clients.')
    expect(html).not.toContain('A short second message when your first one got no reply.')
    expect(html).not.toContain('id="all-lines"')
    // The home page has all of them
    expect(files['index.html']).toContain('A short second message when your first one got no reply.')
  })

  it('keeps the home page as it is in index.html, with its heading and one example in the body', () => {
    expect(files['index.html']).toContain(`<title>${HOME.title}</title>`)
    expect(files['index.html']).toContain(`${HOME.heading}</h1>`)
    expect(files['index.html'].match(/Hi Sarah,/g)).toHaveLength(1)
  })

  it('says why to try it and answers questions on the home page only', () => {
    for (const { title, text } of [...HOME.reasons, ...HOME.questions]) {
      expect(files['index.html']).toContain(`${title}</h3>`)
      expect(files['index.html']).toContain(text)
      for (const { slug } of ALL_PAGES) expect(files[`${slug}/index.html`]).not.toContain(`${title}</h3>`)
    }
    // The button leads back to the question, which cannot be used before the app starts
    expect(files['index.html']).toMatch(/<div inert=""><button[^>]*>.*Write my message<\/button>/)
  })

  it('shows the first question before the app starts, but not as something to use yet', () => {
    const questions = {
      'index.html': 'What do you want to do?',
      'hiring/index.html': 'Have you talked before?',
      'reconnecting/index.html': 'Who is it for?',
    }
    for (const [file, question] of Object.entries(questions)) {
      expect(files[file]).toMatch(new RegExp(`<div inert=""[^>]*>.*${question.replace('?', '\\?')}</h2>`))
    }
  })

  it('serves the same pages in development', () => {
    expect(renderAt(template, `${BASE}hiring/`, BASE)).toBe(files['hiring/index.html'])
    expect(renderAt(template, BASE, BASE)).toBe(files['index.html'])
  })

  it('fails when index.html has lost a tag, so no page ships with the wrong one', () => {
    expect(() => renderFiles(template.replace('<link rel="canonical"', '<link rel="other"'), BASE)).toThrow('canonical')
  })
})
