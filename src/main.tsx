import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { initAnalytics } from './analytics'
import { linkOnPage, takeLink } from './lib/link'
import { pageAt } from './pages'
// Only the weights in use. A browser downloads the alphabets it needs, from this site.
import '@fontsource/courier-prime/400.css'
import '@fontsource/courier-prime/700.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/600.css'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import './styles.css'

// Before analytics, which reports the address: a link can have the recipient's name in it
const page = pageAt(window.location.pathname, import.meta.env.BASE_URL)
const link = linkOnPage(takeLink(), page)
initAnalytics()

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Application root element was not found.')

createRoot(rootElement).render(
  <StrictMode>
    <App link={link} initialPage={page} />
  </StrictMode>,
)
