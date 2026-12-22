import { ALL_PAGES, type Page } from '../pages'
import { SITE_URL } from './site'

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// Fails the build when index.html no longer has what is being replaced, instead of shipping the home page's version
function replaceOne(html: string, pattern: RegExp, replacement: string): string {
  if (html.match(new RegExp(pattern, 'g'))?.length !== 1) throw new Error(`index.html should have one ${pattern}`)
  return html.replace(pattern, () => replacement)
}

function setMeta(html: string, attribute: 'name' | 'property', key: string, value: string): string {
  return replaceOne(
    html,
    new RegExp(`<meta ${attribute}="${key}" content="[^"]*"\\s*/?>`),
    `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`,
  )
}

// index.html with a page's own title, description, address and preview image, and its text in the body
export function pageHtml(template: string, page: Page | null, body: string): string {
  let html = replaceOne(template, /<div id="root"><\/div>/, `<div id="root">${body}</div>`)
  // The home page's own values are already there
  if (!page) return html

  const url = `${SITE_URL}${page.slug}/`
  const image = `${SITE_URL}og/${page.slug}.png`
  const alt = `A short LinkedIn message made with Cold DM Builder: ${page.label}`
  html = replaceOne(html, /<title>[^<]*<\/title>/, `<title>${escapeHtml(page.title)}</title>`)
  html = replaceOne(html, /<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${url}" />`)
  html = setMeta(html, 'name', 'description', page.description)
  html = setMeta(html, 'property', 'og:title', page.title)
  html = setMeta(html, 'property', 'og:description', page.description)
  html = setMeta(html, 'property', 'og:url', url)
  html = setMeta(html, 'property', 'og:image', image)
  html = setMeta(html, 'property', 'og:image:alt', alt)
  html = setMeta(html, 'name', 'twitter:title', page.title)
  html = setMeta(html, 'name', 'twitter:description', page.description)
  html = setMeta(html, 'name', 'twitter:image', image)
  return setMeta(html, 'name', 'twitter:image:alt', alt)
}

export function sitemap(): string {
  const urls = ['', ...ALL_PAGES.map((page) => `${page.slug}/`)].map(
    (path) => `  <url><loc>${SITE_URL}${path}</loc></url>`,
  )
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}
