import { chromium } from 'playwright-core'

// Renders the 1200x630 Open Graph image from the running app.
const address = 'http://127.0.0.1:4173/'
const output = 'public/og-image.png'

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
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' })
  // Skip the first-visit questions: the image shows the builder itself
  await page.addInitScript(() => {
    localStorage.setItem('cold-dm-builder:profile', JSON.stringify({ setupDone: true }))
  })
  await page.goto(address, { waitUntil: 'networkidle' })
  await page.fill('#role', 'founding engineer')
  await page.fill('#company-type', 'an early-stage startup')
  await page.fill('#signature', 'Alex')
  await page.fill('#recipient', 'Sarah')
  await page.locator('#recipient').blur()
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.addStyleTag({
    content: '*, *::before, *::after { animation: none !important; transition: none !important; }',
  })
  await page.screenshot({ path: output })
  await browser.close()
} finally {
  server.kill()
}
