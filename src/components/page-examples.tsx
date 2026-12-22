import { RELATIONSHIPS } from '../content'
import type { Example } from '../lib/example'
import { type PurposePage, pageExamples } from '../pages'
import { UseExample } from './use-example'

// What a purpose's messages look like, for someone who has not answered the questions yet.
// Also written into the HTML at build time, so it has no state and reads nothing from the browser.
export function PageExamples({
  page,
  used,
  onUse,
}: {
  page: PurposePage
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
          Two of the messages the builder can make. The names and details are made up.
        </p>
      </div>
      <ul className="grid gap-6 pr-2 md:grid-cols-2">
        {pageExamples(page).map((example, index) => (
          <li key={example.text} className="sheet flex flex-col gap-3 p-5">
            {/* A purpose for one relationship has nothing to tell apart */}
            {!example.purpose.relationship && (
              <h3 className="text-muted-foreground text-sm">
                {RELATIONSHIPS.find(({ value }) => value === example.relationship)?.label}
              </h3>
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
