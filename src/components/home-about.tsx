import { ArrowUp } from 'lucide-react'
import { LINKEDIN_URL } from '../lib/site'
import { HOME } from '../pages'
import { Button } from './ui/button'

function Points({ points }: { points: { title: string; text: string }[] }) {
  return (
    <ul className="grid gap-x-10 gap-y-6 md:grid-cols-2 lg:grid-cols-3">
      {points.map(({ title, text }) => (
        <li key={title} className="max-w-lg space-y-1">
          <h3 className="text-base font-semibold text-balance">{title}</h3>
          <p className="text-muted-foreground text-pretty">{text}</p>
        </li>
      ))}
    </ul>
  )
}

// Why someone would use it, and what they may want to know first. For the home page, until the first question is
// answered. Also written into the HTML at build time, so it has no state and reads nothing from the browser.
export function HomeAbout({
  onStart,
}: {
  // Goes back up to the question. Null in the HTML that is there before the app starts.
  onStart: (() => void) | null
}) {
  return (
    <div className="space-y-12 pt-4 md:pt-8">
      <section aria-labelledby="why" className="rule-top space-y-6 pt-5">
        <div className="space-y-1">
          <h2 id="why" className="label-caps">
            Why try it
          </h2>
          <p className="text-muted-foreground max-w-lg text-pretty">
            I’m{' '}
            <a href={LINKEDIN_URL} className="text-foreground underline underline-offset-2">
              Alex Kadyrov
            </a>
            . {HOME.story}
          </p>
        </div>
        <Points points={HOME.reasons} />
      </section>
      <section aria-labelledby="questions" className="rule-top space-y-6 pt-5">
        <h2 id="questions" className="label-caps">
          Questions you may have
        </h2>
        <Points points={HOME.questions} />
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
    </div>
  )
}
