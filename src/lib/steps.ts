import type { Purpose } from '../content'

// The questions asked one at a time on the first visit, in order. Reconnecting is always "talked before",
// so it is not asked, and it needs nothing but the name, so it has no details step either.
export type Step = 'name' | 'purpose' | 'recipient' | 'relationship' | 'details'

// Whether the purpose needs anything besides the name, which is asked first
function needsDetails(purpose: Purpose): boolean {
  return purpose.fields.some((field) => field.id !== 'signature')
}

export function stepsFor(purpose: Purpose): Step[] {
  return [
    'name',
    'purpose',
    'recipient',
    ...(purpose.relationship ? [] : (['relationship'] as const)),
    ...(needsDetails(purpose) ? (['details'] as const) : []),
  ]
}

export function nextStep(step: Step, purpose: Purpose): Step | null {
  const steps = stepsFor(purpose)
  return steps[steps.indexOf(step) + 1] ?? null
}

export function previousStep(step: Step, purpose: Purpose): Step | null {
  const steps = stepsFor(purpose)
  const index = steps.indexOf(step)
  return index > 0 ? steps[index - 1] : null
}
