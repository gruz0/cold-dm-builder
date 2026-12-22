import { describe, expect, it } from 'vitest'
import css from './styles.css?raw'

type Colors = Record<string, string>

function colorsOf(selector: ':root' | '.dark'): Colors {
  const block = new RegExp(`^${selector.replace('.', '\\.')} \\{(.*?)^\\}`, 'ms').exec(css)?.[1] ?? ''
  return Object.fromEntries([...block.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map(([, name, hex]) => [name, hex]))
}

// Relative luminance and contrast ratio as WCAG defines them
function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(one: string, other: string): number {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a)
  return (light + 0.05) / (dark + 0.05)
}

const SURFACES = ['background', 'card', 'muted', 'accent']
const PARTS = ['part-opener', 'part-context', 'part-ask', 'part-signoff', 'part-ps']

// [text, what it is on]
const TEXT: [string, string][] = [
  ...SURFACES.flatMap((surface): [string, string][] => [
    ['foreground', surface],
    ['muted-foreground', surface],
    ['primary', surface],
  ]),
  ...PARTS.map((part): [string, string] => ['foreground', part]),
  ['destructive', 'background'],
  ['destructive', 'card'],
  ['primary-foreground', 'primary'],
  ['destructive-foreground', 'destructive'],
]

// What has to be seen to use a control: a field's line and the focus ring
const CONTROLS: [string, string][] = [
  ['input', 'background'],
  ['input', 'card'],
  ['ring', 'background'],
  ['ring', 'card'],
]

describe.each([':root', '.dark'] as const)('the colours of %s', (selector) => {
  const colors = colorsOf(selector)

  it.each(TEXT)('has readable text: %s on %s', (text, surface) => {
    expect(contrast(colors[text], colors[surface])).toBeGreaterThanOrEqual(4.5)
  })

  it.each(CONTROLS)('shows a control: %s on %s', (control, surface) => {
    expect(contrast(colors[control], colors[surface])).toBeGreaterThanOrEqual(3)
  })
})
