import type { Purpose } from '../content'

// The questions asked one at a time on the first visit, in order. The purpose comes first, because the rest depends
// on it, then the other question that takes one click. Reconnecting is always "talked before", so it is not asked.
// Your own name is with the details, which come last. Every purpose has it, so there is always a last question.
export type Step = 'purpose' | 'relationship' | 'recipient' | 'details'

// `answered` are the questions a link has already answered, which are not asked again
export function stepsFor(purpose: Purpose, answered: Step[] = []): Step[] {
  const steps: Step[] = [
    'purpose',
    ...(purpose.relationship ? [] : (['relationship'] as const)),
    'recipient',
    'details',
  ]
  return steps.filter((step) => !answered.includes(step))
}

export function firstStep(purpose: Purpose, answered: Step[] = []): Step {
  return stepsFor(purpose, answered)[0] ?? 'details'
}

// Where "Use this one" on an example goes: it answers the purpose and "talked before". They can still go back to those.
export function stepAfterExample(purpose: Purpose, answered: Step[] = []): Step {
  return firstStep(purpose, [...answered, 'purpose', 'relationship'])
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
