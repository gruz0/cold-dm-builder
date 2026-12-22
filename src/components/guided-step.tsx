import { ArrowLeft, Check } from 'lucide-react'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import {
  type FieldId,
  type Fields,
  fieldNoteName,
  PURPOSES,
  type Purpose,
  type PurposeId,
  RELATIONSHIPS,
  REQUEST_FROM,
  type Relationship,
  type RequestFrom,
} from '../content'
import { effectiveFormat } from '../lib/builder'
import { type Example, neededDetails } from '../lib/example'
import { nextStep, type Step, stepsFor } from '../lib/steps'
import type { Profile } from '../lib/storage'
import { cn } from '../lib/utils'
import { DetailsFields, focusField, RecipientField } from './setup-fields'
import { Button } from './ui/button'
import { Card, CardContent } from './ui/card'

interface GuidedStepProps {
  step: Step
  // Whether the question gets the keyboard when it appears
  takeFocus: boolean
  profile: Profile
  fields: Fields
  purpose: Purpose
  // Questions a link has already answered, which are not counted
  answered: Step[]
  // Questions they have answered here themselves, so going back shows what they chose
  chosen: Step[]
  recipient: string
  // The details that no message can be made without, and that are still empty
  missing: FieldId[]
  // They pressed "Use this one" on an example, so its lines are what they get at the end
  example: Example | null
  // On the page for connection requests: leaves out the purposes that cannot be one
  requestsOnly: boolean
  // Where all the purposes are
  homeUrl: string
  // Someone who is already set up and only wants another purpose can back out
  canCancel: boolean
  onChoosePurpose: (id: PurposeId) => void
  onChooseRelationship: (relationship: Relationship) => void
  onChooseRequestFrom: (requestFrom: RequestFrom) => void
  onRecipientChange: (name: string) => void
  onFieldChange: (field: FieldId, value: string) => void
  onToggleArticle: () => void
  onNext: () => void
  onBack: (() => void) | null
  onCancel: () => void
  onFinish: () => void
}

const QUESTIONS: Record<Step, { title: string; hint?: string }> = {
  purpose: { title: 'What do you want to do?', hint: 'The next questions depend on this.' },
  recipient: {
    title: 'Who is it for?',
    hint: 'Their first name, if you want it in the greeting. You can leave it empty.',
  },
  relationship: { title: 'Have you talked before?', hint: 'This decides how the message opens.' },
  requestFrom: { title: 'Who sent the connection request?', hint: 'Some lines only make sense one way round.' },
  details: { title: 'A few details about you', hint: 'Saved in this browser as you type. Nowhere else.' },
}

// For a purpose whose details are not about you, and not saved. Your own name still is.
const UNSAVED_DETAILS: Partial<Record<PurposeId, { title: string; hint: string }>> = {
  intro: {
    title: 'A few details about the intro',
    hint: 'These are for this message only. Your name is the one thing saved, in this browser.',
  },
  thanks: {
    title: 'What did you talk about?',
    hint: 'It’s for this message only. Your name is the one thing saved, in this browser.',
  },
  recommend: {
    title: 'What did you work on together?',
    hint: 'This gives them something to write about. It’s for this message only. Your name is the one thing saved, in this browser.',
  },
}

function questionFor(step: Step, purpose: Purpose): { title: string; hint?: string } {
  if (step !== 'details') return QUESTIONS[step]
  const unsaved = UNSAVED_DETAILS[purpose.id]
  if (unsaved) return unsaved
  // Nothing but the name to ask for
  if (purpose.fields.every((field) => field.id === 'signature')) {
    return { ...QUESTIONS.details, title: 'What’s your name?' }
  }
  return QUESTIONS.details
}

// What happens to the example they chose, which is no longer in front of them
function exampleNote(step: Step, example: Example, isRequest: boolean): string | null {
  if (step === 'recipient') return 'You’ll get the message you picked, with your own details in it.'
  if (step !== 'details') return null
  // Longer details than the example's can push it over the limit
  if (isRequest) return 'You’ll get the message you picked, or other lines if your details make it too long.'
  const needed = neededDetails(example)
  return `You’ll get the message you picked.${needed && ` Fill in ${needed} to keep every line.`}`
}

// Takes someone who has read on down the page back to the question
export function focusQuestion() {
  const heading = document.getElementById('question')
  const field = heading?.closest('[data-slot=card]')?.querySelector<HTMLElement>('input')
  ;(field ?? heading)?.focus({ preventScroll: true })
  heading?.scrollIntoView()
}

function ChoiceButton({
  label,
  description,
  selected = false,
  onClick,
}: {
  label: string
  description: string
  selected?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-current={selected ? 'true' : undefined}
      onClick={onClick}
      className={cn(
        'bg-card hover:bg-accent focus-visible:ring-ring flex w-full cursor-pointer items-start justify-between gap-3 border p-4 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-[3px]',
        selected && 'border-primary ring-primary ring-1',
      )}
    >
      <span className="space-y-1">
        <span className="block font-semibold">{label}</span>
        <span className="text-muted-foreground block text-sm">{description}</span>
      </span>
      {selected && <Check className="mt-1 size-4 shrink-0" aria-label="Currently selected" />}
    </button>
  )
}

export function GuidedStep(props: GuidedStepProps) {
  const { step, profile, purpose, answered, chosen, canCancel, onBack, onCancel } = props
  const steps = stepsFor(purpose, answered)
  const position = steps.indexOf(step) + 1
  const question = questionFor(step, purpose)
  const note = props.example
    ? exampleNote(step, props.example, effectiveFormat(purpose, profile.format) === 'request')
    : null
  const isLast = nextStep(step, purpose, answered) === null
  const body = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  // They asked for the message without a detail it needs. Not said before that, while they are still filling them in.
  const [tried, setTried] = useState(false)

  // A new question gets the keyboard: the first field if there is one, otherwise the question itself
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a change of question moves focus
  useEffect(() => {
    setTried(false)
    if (!props.takeFocus) return
    const field = body.current?.querySelector<HTMLElement>('input')
    ;(field ?? heading.current)?.focus()
  }, [step])

  function submit(event: FormEvent) {
    event.preventDefault()
    if (isLast && props.missing.length > 0) {
      setTried(true)
      focusField(props.missing[0])
    } else if (isLast) props.onFinish()
    else props.onNext()
  }

  let content: ReactNode = null
  if (step === 'purpose') {
    content = (
      <div className="space-y-3">
        {PURPOSES.filter(({ format }) => !props.requestsOnly || format !== 'dm').map((option) => (
          <ChoiceButton
            key={option.id}
            label={option.label}
            description={option.description}
            selected={(canCancel || chosen.includes(step)) && option.id === profile.purposeId}
            onClick={() => props.onChoosePurpose(option.id)}
          />
        ))}
      </div>
    )
  } else if (step === 'relationship') {
    content = (
      <div className="space-y-3">
        {RELATIONSHIPS.map((option) => (
          <ChoiceButton
            key={option.value}
            label={option.label}
            description={option.description}
            selected={chosen.includes(step) && option.value === profile.relationship}
            onClick={() => props.onChooseRelationship(option.value)}
          />
        ))}
      </div>
    )
  } else if (step === 'requestFrom') {
    content = (
      <div className="space-y-3">
        {REQUEST_FROM.map((option) => (
          <ChoiceButton
            key={option.value}
            label={option.label}
            description={option.description}
            selected={chosen.includes(step) && option.value === profile.requestFrom}
            onClick={() => props.onChooseRequestFrom(option.value)}
          />
        ))}
      </div>
    )
  } else if (step === 'recipient') {
    content = <RecipientField value={props.recipient} onChange={props.onRecipientChange} />
  } else {
    content = (
      <DetailsFields
        profile={profile}
        fields={props.fields}
        specs={purpose.fields}
        onFieldChange={props.onFieldChange}
        onToggleArticle={props.onToggleArticle}
        errors={
          tried
            ? Object.fromEntries(props.missing.map((id) => [id, `Add ${fieldNoteName(id, purpose)} to continue.`]))
            : undefined
        }
      />
    )
  }

  const hasForm = step === 'recipient' || step === 'details'
  const empty = step === 'recipient' && !props.recipient.trim()

  return (
    <Card className="w-full max-w-2xl">
      <CardContent className="space-y-6">
        <div className="space-y-2">
          {!canCancel && (
            <p className="text-muted-foreground label-caps tabular-nums">
              {/* How many there are depends on the purpose */}
              {step === 'purpose' ? `Step ${position}` : `Step ${position} of ${steps.length}`}
            </p>
          )}
          {/* The margin leaves the step above it in view */}
          <h2
            ref={heading}
            id="question"
            tabIndex={-1}
            className="font-typed scroll-mt-16 text-2xl font-bold outline-none"
          >
            {question.title}
          </h2>
          {question.hint && <p className="text-muted-foreground text-sm">{question.hint}</p>}
          {step === 'purpose' && props.requestsOnly && (
            <p className="text-muted-foreground text-sm">
              These can be a connection request. For a direct message, start on the{' '}
              <a href={props.homeUrl} className="text-foreground underline underline-offset-2">
                home page
              </a>
              .
            </p>
          )}
          {note && <p className="text-sm">{note}</p>}
        </div>

        <form ref={body} aria-labelledby="question" onSubmit={submit} className="space-y-6">
          {content}

          {(onBack || canCancel || hasForm) && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                {onBack && (
                  <Button type="button" variant="ghost" onClick={onBack}>
                    <ArrowLeft />
                    Back
                  </Button>
                )}
                {canCancel && step === 'purpose' && (
                  <Button type="button" variant="ghost" onClick={onCancel}>
                    Keep “{purpose.label}”
                  </Button>
                )}
              </div>
              {hasForm && <Button type="submit">{isLast ? 'Show my message' : empty ? 'Skip' : 'Next'}</Button>}
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  )
}
