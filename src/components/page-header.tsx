import type { ReactNode } from 'react'
import { HOME, type PurposePage } from '../pages'

// Also written into the HTML at build time, so it has no state and reads nothing from the browser
export function PageHeader({ page, base, action }: { page: PurposePage | null; base: string; action: ReactNode }) {
  const { heading, intro } = page ?? HOME
  return (
    <header className="relative space-y-4 text-center">
      <div className="flex min-h-9 justify-end sm:absolute sm:top-0 sm:right-0">{action}</div>
      <div className="space-y-2">
        {page && (
          <p className="text-sm font-medium">
            <a href={base} className="underline underline-offset-2">
              {HOME.heading}
            </a>
          </p>
        )}
        <h1 className="text-2xl font-bold text-balance sm:px-32 md:text-3xl lg:text-4xl">{heading}</h1>
      </div>
      <p className="text-muted-foreground mx-auto max-w-2xl text-base text-pretty lg:text-lg">{intro}</p>
    </header>
  )
}
