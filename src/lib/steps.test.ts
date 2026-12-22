import { describe, expect, it } from 'vitest'
import { PURPOSES } from '../content'
import { nextStep, previousStep, stepsFor } from './steps'

const [role, hiring, reconnect, services, followup, connected, intro] = PURPOSES

describe('first-visit steps', () => {
  it('start with your name, then the purpose, then the recipient', () => {
    expect(stepsFor(role)).toEqual(['name', 'purpose', 'recipient', 'relationship', 'details'])
    expect(stepsFor(hiring)).toEqual(['name', 'purpose', 'recipient', 'relationship', 'details'])
    expect(stepsFor(services)).toEqual(['name', 'purpose', 'recipient', 'relationship', 'details'])
  })

  it('skip "have you talked before" when the purpose already says so', () => {
    expect(nextStep('recipient', reconnect)).not.toBe('relationship')
    expect(stepsFor(reconnect)).not.toContain('relationship')
  })

  it('skip the details when the purpose needs nothing but the name', () => {
    expect(stepsFor(reconnect)).toEqual(['name', 'purpose', 'recipient'])
    expect(nextStep('recipient', reconnect)).toBeNull()
    expect(previousStep('recipient', reconnect)).toBe('purpose')
  })

  it('ask only for the name, the purpose and the recipient when following up', () => {
    expect(stepsFor(followup)).toEqual(['name', 'purpose', 'recipient'])
  })

  it('ask what you do, but not whether you have talked, when you have just connected', () => {
    expect(stepsFor(connected)).toEqual(['name', 'purpose', 'recipient', 'details'])
  })

  it('ask who you want to meet, after whether you have talked, when asking for an intro', () => {
    expect(stepsFor(intro)).toEqual(['name', 'purpose', 'recipient', 'relationship', 'details'])
  })

  it('walk forwards and back, and stop at the ends', () => {
    expect(nextStep('name', role)).toBe('purpose')
    expect(nextStep('purpose', role)).toBe('recipient')
    expect(nextStep('recipient', role)).toBe('relationship')
    expect(nextStep('details', role)).toBeNull()
    expect(previousStep('name', role)).toBeNull()
    expect(previousStep('purpose', role)).toBe('name')
    expect(previousStep('details', role)).toBe('relationship')
  })

  it('leave out what a link has already answered, in both directions', () => {
    expect(stepsFor(hiring, ['purpose', 'recipient', 'relationship'])).toEqual(['name', 'details'])
    expect(nextStep('name', hiring, ['purpose'])).toBe('recipient')
    expect(previousStep('recipient', hiring, ['purpose'])).toBe('name')
  })

  it('can end on the name or the purpose when a link answered the rest', () => {
    expect(nextStep('name', reconnect, ['purpose', 'recipient'])).toBeNull()
    expect(nextStep('purpose', reconnect, ['recipient'])).toBeNull()
  })
})
