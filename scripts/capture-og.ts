import { mkdir } from 'node:fs/promises'
import { type Browser, chromium } from 'playwright-core'
import { PURPOSES } from '../src/content'
import { ALL_PAGES, type Page } from '../src/pages'

// Renders the 1200x630 Open Graph images from the running app: the home page's, and one for each of the others.
const address = 'http://127.0.0.1:4173/'

async function capture(browser: Browser, ownPage: Page | null, output: string) {
  // Zoomed in, so the text stays readable in a small preview: 1040x546 becomes 1200x630
  const page = await browser.newPage({
    viewport: { width: 1040, height: 546 },
    deviceScaleFactor: 1200 / 1040,
    colorScheme: 'light',
  })
  // Skip the first-visit questions: the image shows the builder itself
  await page.addInitScript(() => {
    localStorage.setItem('cold-dm-builder:profile', JSON.stringify({ setupDone: true }))
    // The same lines every time, so the image only changes when the page does
    Math.random = () => 0
  })
  await page.goto(address + (ownPage ? `${ownPage.slug}/` : ''), { waitUntil: 'networkidle' })
  // The details that the form shows as placeholders
  const purpose = PURPOSES.find(({ id }) => id === (ownPage?.purposeId ?? 'role')) ?? PURPOSES[0]
  // They fold away once they are filled in, or when only the name is asked for
  await page.locator('[data-slot=card] details').evaluateAll((all) => {
    for (const details of all) (details as HTMLDetailsElement).open = true
  })
  for (const field of purpose.fields) await page.getByLabel(field.label, { exact: true }).fill(field.placeholder)
  await page.fill('#recipient', 'Sarah')
  await page.locator('#recipient').blur()
  // Every preview would say "Your message" otherwise, and nothing would tell the pages apart
  if (ownPage) {
    await page.locator('#your-message').evaluate((heading, text) => {
      heading.textContent = text
    }, ownPage.heading)
  }
  await page.addStyleTag({
    content: `*, *::before, *::after { animation: none !important; transition: none !important; }
      body { visibility: hidden; }
      [data-slot=card]:has(#your-message) { visibility: visible; gap: 0.75rem; padding: 0.75rem 1.5rem 0; }
      /* Bigger than on screen, so it can be read in a small preview */
      #your-message { font: 700 1.5rem var(--font-typed); letter-spacing: 0; text-transform: none; }
      /* Nobody can click a line in an image */
      [data-pointer-hint] { display: none; }
      /* A little tighter than on screen, so the longest message fits */
      .sheet { padding-block: 0.875rem; font-size: 0.9375rem; line-height: 1.45; }`,
  })
  // A screenshot taken before the fonts arrive would show the fallbacks
  await page.evaluate(() => document.fonts.ready)
  // The message is what the app is about, so its card is in the middle and what is around it is hidden
  const overflow = await page.locator('[data-slot=card]', { has: page.locator('#your-message') }).evaluate((card) => {
    card.scrollIntoView({ block: 'center' })
    return card.getBoundingClientRect().height - window.innerHeight
  })
  if (overflow > 0) throw new Error(`The card is ${Math.ceil(overflow)}px too tall for ${output}`)
  await page.screenshot({ path: output })
  await page.close()
}

async function waitForServer() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(address)
      if (response.ok) return
    } catch {
      // The development server is still starting.
    }
    await Bun.sleep(100)
  }
  throw new Error(`Cold DM Builder did not start at ${address}`)
}

const server = Bun.spawn(['bunx', 'vite', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
  stdout: 'ignore',
  stderr: 'inherit',
})

try {
  await waitForServer()
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] })
  await mkdir('public/og', { recursive: true })
  await capture(browser, null, 'public/og-image.png')
  for (const page of ALL_PAGES) await capture(browser, page, `public/og/${page.slug}.png`)
  await browser.close()
} finally {
  server.kill()
}
