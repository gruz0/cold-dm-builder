import { PURPOSES, RELATIONSHIPS } from '../content'
import { exampleText, type PurposePage } from '../pages'

// What a purpose's messages look like, for someone who has not answered the questions yet.
// Also written into the HTML at build time, so it has no state and reads nothing from the browser.
export function PageExamples({ page }: { page: PurposePage }) {
  const purpose = PURPOSES.find((candidate) => candidate.id === page.purposeId)
  return (
    <section aria-labelledby="examples" className="mx-auto w-full max-w-4xl space-y-4">
      <div className="space-y-1 text-center">
        <h2 id="examples" className="text-lg font-semibold">
          What you can get
        </h2>
        <p className="text-muted-foreground text-sm">
          Two of the messages the builder can make. The names and details are made up.
        </p>
      </div>
      <ul className="grid gap-4 md:grid-cols-2">
        {page.examples.map((example) => (
          <li key={example.opener} className="bg-card space-y-3 rounded-xl border p-5">
            {/* A purpose for one relationship has nothing to tell apart */}
            {!purpose?.relationship && (
              <h3 className="text-muted-foreground text-sm">
                {RELATIONSHIPS.find(({ value }) => value === example.relationship)?.label}
              </h3>
            )}
            <p className="text-sm break-words whitespace-pre-line">{exampleText(page, example)}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
