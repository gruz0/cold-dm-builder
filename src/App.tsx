import { useCallback, useEffect, useRef, useState } from 'react'
import { ColdDmBuilder } from './components/cold-dm-builder'
import { PageHeader } from './components/page-header'
import { PurposeLinks } from './components/purpose-links'
import { SuggestLink } from './components/suggest-line'
import { ThemeToggle } from './components/theme-toggle'
import type { LinkValues } from './lib/link'
import { AUTHOR_URL, REPOSITORY_URL, SAY42_URL } from './lib/site'
import { HOME, type Page } from './pages'
import { useTheme } from './theme'

const BASE = import.meta.env.BASE_URL

interface AppProps {
  link: LinkValues
  initialPage: Page | null
  fromHash: boolean
}

export default function App({ link, initialPage, fromHash }: AppProps) {
  const { theme, setTheme } = useTheme()
  const [page, setPage] = useState(initialPage)
  const left = useRef(false)

  // The page is about one purpose, or about connection requests, so it becomes the home page when something else is
  // chosen. What was chosen is not put in the address, because analytics reports it.
  const leavePage = useCallback(() => {
    window.history.replaceState(window.history.state, '', BASE + window.location.search)
    document.title = HOME.title
    left.current = true
    setPage(null)
  }, [])

  // Going back can bring the address of the page they left. Added once, on arrival, so that it comes before the listener
  // of analytics, which would count that address as a visit.
  useEffect(() => {
    const onPopState = () => {
      const { pathname, search } = window.location
      if (left.current && pathname !== BASE) window.history.replaceState(window.history.state, '', BASE + search)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  return (
    <div className="flex min-h-screen flex-col">
      <main className="container mx-auto max-w-6xl flex-1 px-4 py-8 md:py-12">
        <div className="space-y-8">
          <PageHeader page={page} base={BASE} action={<ThemeToggle theme={theme} onChange={setTheme} />} />

          <ColdDmBuilder link={link} page={page} fromHash={fromHash} onLeavePage={leavePage} />
        </div>
      </main>

      <footer className="text-muted-foreground container mx-auto max-w-6xl px-4 pb-8 text-sm">
        <div className="mb-4 border-t pt-6">
          <PurposeLinks page={page} base={BASE} />
        </div>
        {/* On a phone the links wrap, and this keeps them far enough apart to tap */}
        <p className="leading-6">
          Built by{' '}
          <a href={AUTHOR_URL} className="text-foreground underline underline-offset-2">
            Alexander Kadyrov
          </a>{' '}
          ·{' '}
          <a href={REPOSITORY_URL} className="text-foreground underline underline-offset-2">
            Source on GitHub
          </a>{' '}
          · <SuggestLink />
        </p>
        <p className="mt-2">
          Also by Alexander:{' '}
          <a href={SAY42_URL} className="text-foreground underline underline-offset-2">
            Say42
          </a>
          , post on social media every day, even when your week gets busy.
        </p>
        <p className="mt-2 text-xs">An independent project, not affiliated with LinkedIn.</p>
      </footer>
    </div>
  )
}
