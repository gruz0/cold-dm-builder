import { Shuffle } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { RELATIONSHIPS } from '../content'
import { type Example, FIRST_EXAMPLE, shuffleExample } from '../lib/example'
import { Button } from './ui/button'
import { UseExample } from './use-example'

export function exampleLabel({ purpose, relationship }: Example): string {
  // A purpose for one relationship has nothing to tell apart
  if (purpose.relationship) return purpose.label
  return `${purpose.label} · ${RELATIONSHIPS.find(({ value }) => value === relationship)?.label}`
}

// The first question and the example: side by side when there is room, otherwise the question first. From `xl` the
// question is as wide as the ones after it, so it does not change size when the example goes.
export const HOME_COLUMNS =
  'grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[42rem_minmax(0,1fr)]'

// Also written into the HTML at build time, so it has no state and reads nothing from the browser
export function ExampleCard({
  example,
  action,
  used,
  onUse,
}: {
  example: Example
  action: ReactNode
  used: boolean
  onUse: (() => void) | null
}) {
  return (
    <section aria-labelledby="example" className="sheet mr-2 max-w-2xl space-y-3 p-4 sm:p-5">
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="example" className="label-caps flex-1">
          A message it can make
        </h2>
        {action}
      </div>
      <p className="text-muted-foreground text-sm">{exampleLabel(example)}</p>
      {/* As high as the longest message, so a shuffle does not change the size of the card */}
      <div
        id="example-message"
        className="min-h-82 font-typed space-y-2 text-sm leading-normal sm:text-[0.9375rem] break-words whitespace-pre-line min-[23.4375rem]:min-h-72 sm:min-h-59 lg:min-h-76"
      >
        {example.text.split('\n\n').map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="text-muted-foreground text-xs">The names and details are made up.</p>
        <UseExample messageId="example-message" used={used} onUse={onUse} />
      </div>
    </section>
  )
}

// What the builder makes, for someone on the home page who has not answered the questions yet
export function HomeExample({ used, onUse }: { used: Example | null; onUse: (example: Example) => void }) {
  // Someone who used one and came back sees that one again
  const [start] = useState(used ?? FIRST_EXAMPLE)
  const [example, setExample] = useState(start)
  return (
    <div>
      <ExampleCard
        example={example}
        used={example === used}
        onUse={() => onUse(example)}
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
        {example === start ? '' : `${exampleLabel(example)}. ${example.text}`}
      </p>
    </div>
  )
}
