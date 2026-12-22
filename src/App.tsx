import { ColdDmBuilder } from './components/cold-dm-builder'
import { ThemeToggle } from './components/theme-toggle'
import type { LinkValues } from './lib/link'
import { AUTHOR_URL, REPOSITORY_URL, SAY42_URL } from './lib/site'
import { useTheme } from './theme'

export default function App({ link }: { link: LinkValues }) {
  const { theme, setTheme } = useTheme()

  return (
    <div className="flex min-h-screen flex-col">
      <main className="container mx-auto max-w-6xl flex-1 px-4 py-8 md:py-12">
        <div className="space-y-8">
          <header className="relative space-y-4 text-center">
            <div className="flex justify-end sm:absolute sm:top-0 sm:right-0">
              <ThemeToggle theme={theme} onChange={setTheme} />
            </div>
            <h1 className="text-2xl font-bold text-balance md:text-3xl lg:text-4xl">Cold DM Builder</h1>
            <p className="text-muted-foreground mx-auto max-w-2xl text-base text-pretty lg:text-lg">
              Short LinkedIn messages and connection requests, put together from lines a person wrote, not an AI. Pick
              what the message is for, shuffle until it sounds like you, and copy it. Nothing you type leaves your
              browser.
            </p>
          </header>

          <ColdDmBuilder link={link} />
        </div>
      </main>

      <footer className="text-muted-foreground border-t px-4 py-6 text-center text-sm">
        <p>
          Built by{' '}
          <a href={AUTHOR_URL} className="text-foreground underline underline-offset-2">
            Alexander Kadyrov
          </a>{' '}
          ·{' '}
          <a href={REPOSITORY_URL} className="text-foreground underline underline-offset-2">
            Source on GitHub
          </a>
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
