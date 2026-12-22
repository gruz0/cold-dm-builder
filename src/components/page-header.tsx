import type { ReactNode } from 'react'
import { HOME, type Page } from '../pages'

// Also written into the HTML at build time, so it has no state and reads nothing from the browser
export function PageHeader({ page, base, action }: { page: Page | null; base: string; action: ReactNode }) {
  const { heading, intro } = page ?? HOME
  return (
    <header className="relative space-y-4">
      <div className="flex min-h-9 justify-end sm:absolute sm:top-0 sm:right-0">{action}</div>
      <div className="space-y-2">
        {page && (
          <p className="text-sm font-semibold">
            <a href={base} className="underline underline-offset-2">
              {HOME.heading}
            </a>
          </p>
        )}
        {/* The bar after the last word is a typewriter's cursor, drawn so it is not part of the heading's text */}
        <h1 className="font-typed after:bg-primary text-3xl font-bold text-balance break-words after:ml-1 after:inline-block after:h-[0.1em] after:w-[0.55em] after:content-[''] sm:pr-32 lg:text-5xl lg:leading-[1.1]">
          {heading}
        </h1>
      </div>
      {/* Someone who has answered the questions knows what this is. "set-up" is on the page itself: see index.html. */}
      <p className="text-muted-foreground [.set-up_&]:hidden max-w-lg text-base text-pretty lg:max-w-xl lg:text-lg">
        {intro}
      </p>
    </header>
  )
}
