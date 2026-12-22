import { ArrowLeft, Check } from 'lucide-react'
import { type FormEvent, type ReactNode, useEffect, useRef } from 'react'
import {
  type FieldId,
  type Fields,
  isMessageField,
  PURPOSES,
  type Purpose,
  type PurposeId,
  RELATIONSHIPS,
  type Relationship,
} from '../content'
import { nextStep, type Step, stepsFor } from '../lib/steps'
import type { Profile } from '../lib/storage'
import { cn } from '../lib/utils'
import { DetailsFields, NameField, RecipientField } from './setup-fields'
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
  recipient: string
  // Someone who is already set up and only wants another purpose can back out
  canCancel: boolean
  onChoosePurpose: (id: PurposeId) => void
  onChooseRelationship: (relationship: Relationship) => void
  onRecipientChange: (name: string) => void
  onFieldChange: (field: FieldId, value: string) => void
  onToggleArticle: () => void
  onNext: () => void
  onBack: (() => void) | null
  onCancel: () => void
  onFinish: () => void
}

const QUESTIONS: Record<Step, { title: string; hint?: string }> = {
  name: { title: 'What’s your name?' },
  purpose: { title: 'What do you want to do?', hint: 'The next questions depend on this.' },
  recipient: {
    title: 'Who is it for?',
    hint: 'Their first name, if you want it in the greeting. You can leave it empty.',
  },
  relationship: { title: 'Have you talked before?', hint: 'This decides how the message opens.' },
  details: { title: 'A few details about you', hint: 'Saved in this browser as you type. Nowhere else.' },
}

// For a purpose whose details are about someone else, and not saved
const UNSAVED_DETAILS = { title: 'A few details about the intro', hint: 'For this message only. Never saved.' }

function questionFor(step: Step, purpose: Purpose, name: string): { title: string; hint?: string } {
  // The name greets you where it reads naturally, and is left out when it was skipped
  if (step === 'purpose' && name) return { ...QUESTIONS.purpose, title: `${name}, what do you want to do?` }
  if (step === 'details' && purpose.fields.some((field) => isMessageField(field.id))) return UNSAVED_DETAILS
  return QUESTIONS[step]
}

function ChoiceButton({
  label,
  description,
  selected,
  onClick,
}: {
  label: string
  description: string
  selected: boolean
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
  const { step, profile, purpose, answered, canCancel, onBack, onCancel } = props
  const steps = stepsFor(purpose, answered)
  const position = steps.indexOf(step) + 1
  const name = profile.fields.signature.trim()
  const question = questionFor(step, purpose, name)
  const isLast = nextStep(step, purpose, answered) === null
  const body = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  // A new question gets the keyboard: the first field if there is one, otherwise the question itself
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a change of question moves focus
  useEffect(() => {
    if (!props.takeFocus) return
    const field = body.current?.querySelector<HTMLElement>('input')
    ;(field ?? heading.current)?.focus()
  }, [step])

  function submit(event: FormEvent) {
    event.preventDefault()
    if (isLast) props.onFinish()
    else props.onNext()
  }

  let content: ReactNode = null
  if (step === 'purpose') {
    content = (
      <div className="space-y-3">
        {PURPOSES.map((option) => (
          <ChoiceButton
            key={option.id}
            label={option.label}
            description={option.description}
            selected={canCancel && option.id === profile.purposeId}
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
            selected={option.value === profile.relationship}
            onClick={() => props.onChooseRelationship(option.value)}
          />
        ))}
      </div>
    )
  } else if (step === 'name') {
    content = (
      <NameField value={profile.fields.signature} onChange={(value) => props.onFieldChange('signature', value)} />
    )
  } else if (step === 'recipient') {
    content = <RecipientField value={props.recipient} onChange={props.onRecipientChange} />
  } else {
    content = (
      <DetailsFields
        profile={profile}
        fields={props.fields}
        purpose={purpose}
        skip={['signature']}
        onFieldChange={props.onFieldChange}
        onToggleArticle={props.onToggleArticle}
      />
    )
  }

  const hasForm = step === 'name' || step === 'recipient' || step === 'details'
  const empty = step === 'name' ? !name : step === 'recipient' ? !props.recipient.trim() : false

  return (
    <Card className="w-full max-w-2xl">
      <CardContent className="space-y-6">
        <div className="space-y-2">
          {!canCancel && (
            <p className="text-muted-foreground label-caps tabular-nums">
              Step {position} of {steps.length}
            </p>
          )}
          <h2 ref={heading} tabIndex={-1} className="font-typed text-2xl font-bold outline-none">
            {question.title}
          </h2>
          {question.hint && <p className="text-muted-foreground text-sm">{question.hint}</p>}
        </div>

        <form ref={body} onSubmit={submit} className="space-y-6">
          {content}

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
        </form>
      </CardContent>
    </Card>
  )
}
