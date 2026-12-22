import { describe, expect, it } from 'vitest'
import form from '../../.github/ISSUE_TEMPLATE/suggest-a-line.yml?raw'
import { PURPOSES, RELATIONSHIPS } from '../content'
import { PART_LABELS } from './builder'
import { SUGGEST_FORM_URL, SUGGEST_MAILTO } from './suggest'

const questions = form.split(/^ {2}- type: /m)

// The choices of one question in the form
function optionsOf(id: string): string[] {
  const question = questions.find((block) => block.includes(`    id: ${id}\n`)) ?? ''
  return Array.from(question.matchAll(/^ {8}- (.+)$/gm), (match) => match[1])
}

describe('the form for suggesting a line', () => {
  it('offers the same choices as the builder', () => {
    expect(optionsOf('purpose')).toEqual(PURPOSES.map(({ label }) => label))
    expect(optionsOf('part')).toEqual([PART_LABELS.opener, PART_LABELS.context, PART_LABELS.ask])
    expect(optionsOf('relationship')).toEqual([...RELATIONSHIPS.map(({ label }) => label), 'Either'])
  })

  // GitHub picks the first option of a required single choice, so skipping it would send a wrong answer
  it('starts every single choice empty', () => {
    const single = questions.filter((block) => block.startsWith('dropdown') && !block.includes('multiple: true'))
    expect(single).toHaveLength(3)
    for (const question of single) expect(question).not.toContain('required: true')
  })

  // GitHub would get anything added to the address, and nothing typed in the app may leave the browser
  it('is linked to by its file name, with nothing else in the address', () => {
    expect(SUGGEST_FORM_URL).toBe('https://github.com/gruz0/cold-dm-builder/issues/new?template=suggest-a-line.yml')
  })
})

describe('the email for suggesting a line', () => {
  const email = new URL(SUGGEST_MAILTO)
  const body = email.searchParams.get('body') ?? ''

  it('goes to the owner, with a subject', () => {
    expect(email.protocol).toBe('mailto:')
    expect(email.pathname).toBe('hi@alexkadyrov.com')
    expect(email.searchParams.get('subject')).toBe('Line suggestion for Cold DM Builder')
  })

  it('asks for the same confirmations as the form', () => {
    const confirmations = Array.from(form.matchAll(/- label: (.+)$/gm), (match) => match[1])
    expect(confirmations).toHaveLength(3)
    // Outside the repository, "this project" says nothing
    for (const text of confirmations) expect(body).toContain(text.replace('this project', 'Cold DM Builder'))
  })

  // Windows cuts off or ignores addresses longer than about 2,000 characters
  it('is short enough for mail apps, and has line breaks they all understand', () => {
    expect(SUGGEST_MAILTO.length).toBeLessThan(2000)
    expect(SUGGEST_MAILTO).not.toMatch(/(?<!%0D)%0A/)
    expect(SUGGEST_MAILTO).not.toContain('+')
  })
})
