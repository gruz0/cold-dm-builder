import { ArrowUp } from 'lucide-react'
import { type PurposePage, pageLines } from '../pages'
import { SuggestNote } from './suggest-line'
import { Button } from './ui/button'

// Every line the builder can pick for a purpose, for someone who wants to read them before answering anything.
// Also written into the HTML at build time, so it has no state and reads nothing from the browser.
export function PageLines({
  page,
  onStart,
}: {
  page: PurposePage
  // Goes back up to the question. Null in the HTML that is there before the app starts.
  onStart: (() => void) | null
}) {
  return (
    <section aria-labelledby="all-lines" className="rule-top w-full max-w-4xl space-y-6 pt-5">
      <div className="space-y-1">
        <h2 id="all-lines" className="label-caps">
          Every line it can use
        </h2>
        <p className="text-muted-foreground max-w-md text-sm">
          A message gets one of each: an opener, a context line and an ask. The opener follows the greeting, so it
          starts in lowercase. You can add lines of your own in the builder.
        </p>
      </div>
      <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
        {pageLines(page).map(({ title, lines }) => (
          <div key={title} className="min-w-0">
            <h3 className="border-b pb-2 text-base font-semibold">{title}</h3>
            <ul>
              {lines.map(({ text, note }) => (
                <li key={text} className="border-b py-2">
                  <span className="font-typed block break-words">{text}</span>
                  {note && <span className="text-muted-foreground block text-xs">{note}</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div inert={!onStart}>
        <SuggestNote>Wrote one of your own?</SuggestNote>
      </div>
      <div inert={!onStart}>
        {/* Wraps for someone with large text on a narrow screen */}
        <Button
          type="button"
          variant="outline"
          className="h-auto min-h-9 max-w-full whitespace-normal"
          onClick={onStart ?? undefined}
        >
          <ArrowUp />
          Write my message
        </Button>
      </div>
    </section>
  )
}
