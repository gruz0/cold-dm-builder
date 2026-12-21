// The same file that is served next to the app, so the prompt and the link cannot say different things
import instructions from '../../public/SETUP.md?raw'

export const SETUP_INSTRUCTIONS = instructions

// What the user pastes into their AI. The instructions are in it, so it also works with an AI that cannot open links.
export function setupPrompt(setup: string): string {
  return [
    'Set up my Cold DM Builder. The instructions are below, followed by my current setup.',
    'Ask me what you need to know first, then give me the whole setup back as one JSON block, which I will paste into the app.',
    SETUP_INSTRUCTIONS.trim(),
    '## My current setup',
    `\`\`\`json\n${setup}\n\`\`\``,
  ].join('\n\n')
}
