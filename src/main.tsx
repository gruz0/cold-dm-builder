import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { initAnalytics } from './analytics'
import { linkOnPage, takeLink } from './lib/link'
import { pageAt } from './pages'

// Before analytics, which reports the address: a link can have the recipient's name in it
const page = pageAt(window.location.pathname, import.meta.env.BASE_URL)
const opened = takeLink()
const link = linkOnPage(opened, page)
initAnalytics()

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Application root element was not found.')

createRoot(rootElement).render(
  <StrictMode>
    <App link={link} initialPage={page} fromHash={Object.keys(opened).length > 0} />
  </StrictMode>,
)
