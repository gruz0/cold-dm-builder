import { describe, expect, it } from 'vitest'
import { PURPOSES } from '../content'
import { firstStep, nextStep, previousStep, stepAfterExample, stepsFor } from './steps'

const [role, hiring, reconnect, services, followup, connected, intro, thanks, recommend] = PURPOSES

describe('first-visit steps', () => {
  it('start with the purpose and leave what has to be typed for last', () => {
    for (const purpose of [role, hiring, services, intro]) {
      expect(stepsFor(purpose)).toEqual(['purpose', 'relationship', 'recipient', 'details'])
    }
  })

  it('skip "have you talked before" when the purpose already says so', () => {
    for (const purpose of [reconnect, followup, thanks, recommend]) {
      expect(stepsFor(purpose)).toEqual(['purpose', 'recipient', 'details'])
    }
  })

  it('ask who sent the request only for someone who is newly connected', () => {
    expect(stepsFor(connected)).toEqual(['purpose', 'requestFrom', 'recipient', 'details'])
    expect(firstStep(connected, ['purpose'])).toBe('requestFrom')
    expect(previousStep('recipient', connected)).toBe('requestFrom')
  })

  it('always end with the details, because every purpose has your name there', () => {
    for (const purpose of PURPOSES) {
      expect(purpose.fields.map(({ id }) => id)).toContain('signature')
      expect(stepsFor(purpose, ['purpose', 'relationship', 'requestFrom', 'recipient'])).toEqual(['details'])
    }
  })

  it('walk forwards and back, and stop at the ends', () => {
    expect(nextStep('purpose', role)).toBe('relationship')
    expect(nextStep('relationship', role)).toBe('recipient')
    expect(nextStep('recipient', role)).toBe('details')
    expect(nextStep('details', role)).toBeNull()
    expect(previousStep('purpose', role)).toBeNull()
    expect(previousStep('relationship', role)).toBe('purpose')
    expect(previousStep('details', role)).toBe('recipient')
    expect(previousStep('recipient', reconnect)).toBe('purpose')
  })

  it('leave out what a link has already answered, in both directions', () => {
    expect(stepsFor(hiring, ['purpose', 'recipient'])).toEqual(['relationship', 'details'])
    expect(nextStep('relationship', hiring, ['purpose', 'recipient'])).toBe('details')
    expect(previousStep('relationship', hiring, ['purpose'])).toBeNull()
  })

  it('open with the first question that is not answered yet', () => {
    expect(firstStep(role)).toBe('purpose')
    expect(firstStep(hiring, ['purpose'])).toBe('relationship')
    expect(firstStep(reconnect, ['purpose'])).toBe('recipient')
    expect(firstStep(hiring, ['purpose', 'recipient', 'relationship'])).toBe('details')
  })

  it('go to the recipient after "Use this one", or to the details when a link has the name', () => {
    for (const purpose of PURPOSES) {
      expect(stepAfterExample(purpose)).toBe('recipient')
      expect(stepAfterExample(purpose, ['purpose', 'recipient'])).toBe('details')
    }
  })
})
