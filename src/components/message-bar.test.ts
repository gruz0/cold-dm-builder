import { type ComponentProps, createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MessageBar } from './message-bar'

// Not a class such as "hover:"
const OVER = /\d over</

function bar(props: Partial<ComponentProps<typeof MessageBar>> = {}) {
  return renderToStaticMarkup(
    createElement(MessageBar, {
      characters: 142,
      limit: null,
      notice: null,
      noticeId: 'why',
      complete: true,
      copied: false,
      onShowMessage: () => {},
      onCopy: () => {},
      ...props,
    }),
  )
}

describe('the bar under an open list of lines', () => {
  it('counts a direct message without a limit', () => {
    expect(bar()).toContain('142 characters')
    expect(bar({ characters: 900 })).not.toMatch(OVER)
  })

  it('says how far a connection request is over the limit', () => {
    expect(bar({ limit: 200 })).toContain('142 / 200')
    expect(bar({ characters: 200, limit: 200 })).not.toMatch(OVER)
    expect(bar({ characters: 212, limit: 200 })).toContain('>12 over<')
  })

  it('says what to do about a message over the limit, unless there is something else to say', () => {
    const advice = 'Choose a shorter line'
    expect(bar({ characters: 212, limit: 200 })).toContain(advice)
    expect(bar({ characters: 200, limit: 200 })).not.toContain(advice)
    const html = bar({ characters: 212, limit: 200, notice: 'Could not copy.' })
    expect(html).toContain('Could not copy.')
    expect(html).not.toContain(advice)
  })

  it('says why the message cannot be copied', () => {
    const html = bar({ complete: false, notice: 'Add your role first.' })
    expect(html).toContain('Add your role first.')
    expect(html).toContain('aria-disabled="true" aria-describedby="why"')
    expect(bar()).not.toContain('aria-describedby')
  })
})
