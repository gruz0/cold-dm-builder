import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { initAnalytics } from './analytics'
import { takeLink } from './lib/link'
import './styles.css'

// Before analytics, which reports the address: a link can have the recipient's name in it
const link = takeLink()
initAnalytics()

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Application root element was not found.')

createRoot(rootElement).render(
  <StrictMode>
    <App link={link} />
  </StrictMode>,
)
