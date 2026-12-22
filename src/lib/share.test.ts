import { describe, expect, it } from 'vitest'
import { nextShareState, type ShareEvent, type ShareState } from './share'

const play = (state: ShareState, ...events: ShareEvent[]) => events.reduce(nextShareState, state)

describe('nextShareState', () => {
  it('asks after a message was copied and the person left and came back', () => {
    expect(play('idle', 'copy')).toBe('copied')
    expect(play('idle', 'copy', 'leave')).toBe('away')
    expect(play('idle', 'copy', 'leave', 'return')).toBe('shown')
  })

  it('does not ask someone who has not copied anything', () => {
    expect(play('idle', 'leave', 'return')).toBe('idle')
    expect(play('idle', 'copy-in-list', 'leave', 'return')).toBe('idle')
  })

  it('takes a tab switch, which is reported twice each way, as one', () => {
    expect(play('idle', 'copy', 'leave', 'leave', 'return', 'return')).toBe('shown')
  })

  it('waits again when another message is copied before it asks', () => {
    for (const copy of ['copy', 'copy-in-list'] as const) {
      expect(play('idle', 'copy', 'leave', copy, 'return')).toBe('copied')
      expect(play('idle', 'copy', 'leave', copy, 'leave', 'return')).toBe('shown')
    }
  })

  it('goes away when another message is copied, so the link cannot replace it', () => {
    expect(play('shown', 'copy')).toBe('done')
    expect(play('shown', 'copy-in-list')).toBe('done')
  })

  it('never asks twice', () => {
    expect(play('shown', 'close')).toBe('done')
    expect(play('done', 'copy', 'leave', 'return')).toBe('done')
  })

  it('is not closed before it was shown', () => {
    expect(play('idle', 'copy', 'close', 'leave', 'close', 'return')).toBe('shown')
  })
})
