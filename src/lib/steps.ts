import type { Purpose } from '../content'

// The questions asked one at a time on the first visit, in order. Reconnecting is always "talked before",
// so it is not asked, and it needs nothing but the name, so it has no details step either.
export type Step = 'name' | 'purpose' | 'recipient' | 'relationship' | 'details'

// Whether the purpose needs anything besides the name, which is asked first
function needsDetails(purpose: Purpose): boolean {
  return purpose.fields.some((field) => field.id !== 'signature')
}

// `answered` are the questions a link has already answered, which are not asked again
export function stepsFor(purpose: Purpose, answered: Step[] = []): Step[] {
  const steps: Step[] = [
    'name',
    'purpose',
    'recipient',
    ...(purpose.relationship ? [] : (['relationship'] as const)),
    ...(needsDetails(purpose) ? (['details'] as const) : []),
  ]
  return steps.filter((step) => !answered.includes(step))
}

export function nextStep(step: Step, purpose: Purpose, answered: Step[] = []): Step | null {
  const steps = stepsFor(purpose, answered)
  return steps[steps.indexOf(step) + 1] ?? null
}

export function previousStep(step: Step, purpose: Purpose, answered: Step[] = []): Step | null {
  const steps = stepsFor(purpose, answered)
  const index = steps.indexOf(step)
  return index > 0 ? steps[index - 1] : null
}
