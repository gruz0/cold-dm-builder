import { renderToStaticMarkup } from 'react-dom/server'
import { pageHtml, sitemap } from './lib/page-html'
import { PAGES, type PurposePage, pageAt } from './pages'
import { StaticPage } from './static-page'

// Runs in Node when the site is built or served in development, never in the browser: see scripts/purpose-pages.ts

function render(template: string, page: PurposePage | null, base: string): string {
  return pageHtml(template, page, renderToStaticMarkup(<StaticPage page={page} base={base} />))
}

export function renderAt(template: string, pathname: string, base: string): string {
  return render(template, pageAt(pathname, base), base)
}

// Every file to add to the build, by its path
export function renderFiles(template: string, base: string): Record<string, string> {
  return {
    'index.html': render(template, null, base),
    ...Object.fromEntries(PAGES.map((page) => [`${page.slug}/index.html`, render(template, page, base)])),
    'sitemap.xml': sitemap(),
  }
}
