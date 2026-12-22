import { Shuffle } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { RELATIONSHIPS } from '../content'
import { type Example, FIRST_EXAMPLE, shuffleExample } from '../lib/example'
import { Button } from './ui/button'

function labelFor({ purpose, relationship }: Example): string {
  // A purpose for one relationship has nothing to tell apart
  if (purpose.relationship) return purpose.label
  return `${purpose.label} · ${RELATIONSHIPS.find(({ value }) => value === relationship)?.label}`
}

// Also written into the HTML at build time, so it has no state and reads nothing from the browser
export function ExampleCard({ example, action }: { example: Example; action: ReactNode }) {
  return (
    <section aria-labelledby="example" className="sheet mr-2 max-w-2xl space-y-3 p-4 sm:p-5">
      <div className="flex min-h-8 items-center justify-between gap-4">
        <h2 id="example" className="label-caps">
          A message it can make
        </h2>
        {action}
      </div>
      <p className="text-muted-foreground text-sm">{labelFor(example)}</p>
      {/* As high as the longest message, so a shuffle does not move the question below */}
      <div className="min-h-82 font-typed space-y-2 text-sm leading-normal sm:text-[0.9375rem] break-words whitespace-pre-line min-[23.4375rem]:min-h-72 sm:min-h-59">
        {example.text.split('\n\n').map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <p className="text-muted-foreground text-xs">The names and details are made up.</p>
    </section>
  )
}

// What the builder makes, for someone on the home page who has not answered the questions yet
export function HomeExample() {
  const [example, setExample] = useState(FIRST_EXAMPLE)
  return (
    <div>
      <ExampleCard
        example={example}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Shuffle the example"
            onClick={() => setExample(shuffleExample(example))}
          >
            <Shuffle />
            Shuffle
          </Button>
        }
      />
      {/* Says nothing until the first shuffle */}
      <p role="status" className="sr-only">
        {example === FIRST_EXAMPLE ? '' : `${labelFor(example)}. ${example.text}`}
      </p>
    </div>
  )
}
