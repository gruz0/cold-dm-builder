import { RELATIONSHIPS, REQUEST_FROM_NOTES } from '../content'
import { countCharacters, REQUEST_LIMIT } from '../lib/builder'
import type { Example } from '../lib/example'
import { type Page, pageExamples } from '../pages'
import { exampleLabel } from './home-example'
import { UseExample } from './use-example'

// What the messages of a page look like, for someone who has not answered the questions yet.
// Also written into the HTML at build time, so it has no state and reads nothing from the browser.
export function PageExamples({
  page,
  used,
  onUse,
}: {
  page: Page
  used: Example | null
  // Null in the HTML that is there before the app starts
  onUse: ((example: Example) => void) | null
}) {
  return (
    <section aria-labelledby="examples" className="rule-top w-full max-w-4xl space-y-4 pt-5">
      <div className="space-y-1">
        <h2 id="examples" className="label-caps">
          What you can get
        </h2>
        <p className="text-muted-foreground text-sm">
          {page.purposeId
            ? 'Two of the messages the builder can make. The names and details are made up.'
            : `All of these fit in ${REQUEST_LIMIT} characters, with the name and the sign-off counted. The names and details are made up.`}
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-6 pr-2 md:grid-cols-2">
        {pageExamples(page).map((example, index) => (
          <li key={example.text} className="sheet flex flex-col gap-3 p-5">
            {!page.purposeId && (
              <div className="text-muted-foreground flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
                <h3>{exampleLabel(example)}</h3>
                <p className="tabular-nums">
                  {countCharacters(example.text)} / {REQUEST_LIMIT}
                  <span className="sr-only"> characters</span>
                </p>
              </div>
            )}
            {/* A purpose for one relationship has nothing to tell apart */}
            {page.purposeId && !example.purpose.relationship && (
              <h3 className="text-muted-foreground text-sm">
                {RELATIONSHIPS.find(({ value }) => value === example.relationship)?.label}
              </h3>
            )}
            {example.requestFrom && (
              <h3 className="text-muted-foreground text-sm">{REQUEST_FROM_NOTES[example.requestFrom]}</h3>
            )}
            <p id={`example-${index + 1}`} className="font-typed grow break-words whitespace-pre-line">
              {example.text}
            </p>
            <UseExample
              messageId={`example-${index + 1}`}
              used={example.text === used?.text}
              onUse={onUse && (() => onUse(example))}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
