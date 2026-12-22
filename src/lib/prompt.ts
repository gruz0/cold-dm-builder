// The same file that is served next to the app, so the prompt and the link cannot say different things
import instructions from '../../public/SETUP.md?raw'
import { type Line, PURPOSES, type Purpose } from '../content'

export const SETUP_INSTRUCTIONS = instructions

function list(title: string, lines: Line[]): string[] {
  if (lines.length === 0) return []
  const items = lines.map((line) => {
    const notes = [
      line.only && `"${line.only}" only`,
      line.requestFrom && `requestFrom "${line.requestFrom}" only`,
      line.dmOnly && 'DM only',
    ].filter(Boolean)
    return notes.length > 0 ? `- ${line.text} (${notes.join(', ')})` : `- ${line.text}`
  })
  return [`${title}:\n\n${items.join('\n')}`]
}

function purposeLines(purpose: Purpose): string[] {
  return [
    `### \`${purpose.id}\``,
    ...list('Openers, `"new"`', purpose.openers.new),
    ...list('Openers, `"known"`', purpose.openers.known),
    ...list('Context', purpose.context),
    ...list('Ask', purpose.ask),
  ]
}

// Read from the app's own lines, so the AI always sees the ones this version picks from
const BUILT_IN_LINES = [
  '## Lines already in the app',
  'The app picks from these together with mine. Don’t repeat or reword them, and don’t add them to the setup. A new line has to read well next to them.',
  ...PURPOSES.flatMap(purposeLines),
].join('\n\n')

// What the user pastes into their AI. The instructions are in it, so it also works with an AI that cannot open links.
export function setupPrompt(setup: string): string {
  return [
    'Set up my Cold DM Builder. Below are the instructions, the lines already in the app, and my current setup.',
    'Ask me what you need to know first, then give me the whole setup back as one JSON block, which I will paste into the app.',
    SETUP_INSTRUCTIONS.trim(),
    BUILT_IN_LINES,
    '## My current setup',
    `\`\`\`json\n${setup}\n\`\`\``,
  ].join('\n\n')
}
