import { describe, expect, it } from 'vitest'
import { createStepHistory } from './step-history'
import type { Step } from './steps'

// A tab: its entries, and a browser that moves only when `settle` is called, as a real one does a moment later
function openTab(entries: unknown[] = [null], canAsk: (step: Step) => boolean = () => true) {
  let index = entries.length - 1
  let moves: number[] = []
  let left = false
  const history = {
    scrollRestoration: 'auto' as ScrollRestoration,
    get state() {
      return entries[index]
    },
    pushState(state: unknown) {
      entries.splice(index + 1, entries.length, state)
      index += 1
    },
    replaceState(state: unknown) {
      entries[index] = state
    },
    go(delta = 0) {
      moves.push(delta)
    },
  }
  let steps = createStepHistory(history)
  let step: Step | null = null

  const tab = {
    show(next: Step | null) {
      step = next
      steps.show(step)
    },
    settle() {
      while (moves.length > 0) {
        const [delta] = moves
        moves = moves.slice(1)
        if (index + delta < 0) {
          left = true
          return
        }
        index += delta
        const next = steps.arrive(history.state, canAsk)
        if (next) step = next
        steps.show(step)
      }
    },
    press(delta: number) {
      history.go(delta)
      tab.settle()
    },
    pageBack(previous: Step, settle = true) {
      if (!steps.back(previous)) tab.show(previous)
      if (settle) tab.settle()
    },
    reload(first: Step | null) {
      steps = createStepHistory(history)
      tab.show(first)
      tab.settle()
    },
    openLink(next: Step) {
      history.pushState(null)
      steps.arrive(null, canAsk)
      tab.show(next)
    },
    history,
    entries,
    step: () => step,
    position: () => index,
    hasLeft: () => left,
  }
  return tab
}

function answerAll(tab: ReturnType<typeof openTab>) {
  for (const step of ['purpose', 'relationship', 'recipient', 'details'] as const) tab.show(step)
}

describe('the Back button during the first questions', () => {
  it('goes to the previous question, and leaves from the first', () => {
    const tab = openTab()
    answerAll(tab)
    const seen = [1, 2, 3].map(() => {
      tab.press(-1)
      return tab.step()
    })
    expect(seen).toEqual(['recipient', 'relationship', 'purpose'])
    expect(tab.hasLeft()).toBe(false)
    tab.press(-1)
    expect(tab.hasLeft()).toBe(true)
  })

  it('goes forward again, until another answer is given', () => {
    const tab = openTab()
    answerAll(tab)
    tab.press(-2)
    tab.press(1)
    expect(tab.step()).toBe('recipient')
    tab.press(-2)
    tab.show('recipient')
    expect(tab.entries).toHaveLength(2)
  })

  it('adds one entry for each question, however often it is drawn', () => {
    const tab = openTab()
    for (const step of ['purpose', 'purpose', 'relationship', 'relationship'] as const) tab.show(step)
    expect(tab.entries).toHaveLength(2)
  })

  it('leaves the site from the finished message', () => {
    const tab = openTab()
    answerAll(tab)
    tab.show(null)
    // Drawn again before the browser has moved
    tab.show(null)
    tab.settle()
    expect(tab.position()).toBe(0)
    expect(tab.hasLeft()).toBe(false)
    expect(tab.history.scrollRestoration).toBe('auto')
  })

  it('does not go forward from the finished message to a question', () => {
    const tab = openTab()
    answerAll(tab)
    tab.show(null)
    tab.settle()
    tab.press(1)
    expect(tab.step()).toBeNull()
    expect(tab.position()).toBe(0)
  })

  it('starts over after a reload', () => {
    const tab = openTab()
    answerAll(tab)
    tab.reload('purpose')
    expect(tab.position()).toBe(0)
    tab.show('relationship')
    expect(tab.entries).toHaveLength(2)
    tab.press(-1)
    expect(tab.step()).toBe('purpose')
  })

  it('asks the questions again without going back to the message', () => {
    const tab = openTab()
    tab.show('relationship')
    tab.show(null)
    tab.show('purpose')
    expect(tab.entries).toHaveLength(1)
    tab.show('relationship')
    tab.press(-1)
    expect(tab.step()).toBe('purpose')
  })

  it('leaves the history alone when there are no questions', () => {
    const tab = openTab()
    tab.show(null)
    expect(tab.entries).toEqual([null])
  })
})

describe('the Back button on the page', () => {
  it('is the same as the browser’s', () => {
    const tab = openTab()
    answerAll(tab)
    tab.pageBack('recipient')
    expect(tab.step()).toBe('recipient')
    expect(tab.position()).toBe(2)
  })

  it('moves once when it is pressed twice before the browser has moved', () => {
    const tab = openTab()
    answerAll(tab)
    tab.pageBack('recipient', false)
    tab.pageBack('recipient', false)
    tab.settle()
    expect(tab.position()).toBe(2)
  })

  it('goes to a question that an example skipped, and from there to where the example was', () => {
    const tab = openTab()
    tab.show('purpose')
    tab.show('recipient')
    tab.pageBack('relationship')
    expect(tab.step()).toBe('relationship')
    tab.pageBack('purpose')
    expect(tab.step()).toBe('purpose')
    expect(tab.position()).toBe(0)
  })
})

describe('a link opened during the first questions', () => {
  it('has the next question as its own, also when that is the same one', () => {
    for (const next of ['relationship', 'recipient'] as const) {
      const tab = openTab()
      tab.show('purpose')
      tab.show('relationship')
      tab.openLink(next)
      expect(tab.entries).toHaveLength(3)
      tab.show('details')
      tab.press(-1)
      expect(tab.step()).toBe(next)
    }
  })

  it('stays on the question when the one before it is not asked any more', () => {
    const tab = openTab([null], (step) => step !== 'relationship')
    tab.show('relationship')
    tab.show('recipient')
    tab.press(-1)
    expect(tab.step()).toBe('recipient')
    expect(tab.entries).toHaveLength(2)
  })
})

it('puts nothing in the history but the name of the question', () => {
  const tab = openTab()
  tab.show('purpose')
  tab.show('relationship')
  expect(tab.entries[1]).toEqual({ coldDmQuestion: { step: 'relationship', depth: 1, from: 'purpose' } })
})
