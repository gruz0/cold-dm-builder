import { PAGES, type PurposePage } from '../pages'

// Also written into the HTML at build time, so it has no state and reads nothing from the browser
export function PurposeLinks({ page, base }: { page: PurposePage | null; base: string }) {
  return (
    <nav aria-label="Messages by purpose">
      <ul className="flex flex-wrap gap-x-4 gap-y-2">
        {PAGES.map(({ slug, label }) => (
          <li key={slug}>
            <a
              href={`${base}${slug}/`}
              aria-current={slug === page?.slug ? 'page' : undefined}
              className="text-foreground hover:text-primary underline underline-offset-2 aria-[current=page]:no-underline"
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
