import { type Line, PURPOSES, type PurposeId, RELATIONSHIPS, type Relationship } from './content'
import { fillLine, guessArticle } from './lib/builder'
import { type Example, type ExampleLines, exampleFields, makeExample } from './lib/example'

// Each purpose has an address of its own, with its own title and preview image: /cold-dm-builder/hiring/
// The build writes them (see scripts/purpose-pages.ts), and the app reads the address to know where it is.

export interface PurposePage {
  purposeId: PurposeId
  // Part of the address. People share it, so it should never change.
  slug: string
  // The name of the page in links to it
  label: string
  heading: string
  intro: string
  // For search results and link previews
  title: string
  description: string
  examples: ExampleLines[]
}

export const HOME = {
  title: 'Cold DM Builder: short LinkedIn messages, no AI',
  heading: 'Cold DM Builder',
  intro:
    'Short LinkedIn messages and connection requests, put together from ready-made lines, with no AI in the app. Pick what the message is for, shuffle, change any line until it sounds like you, and copy it. Nothing you type leaves your browser.',
}

export const PAGES: PurposePage[] = [
  {
    purposeId: 'role',
    slug: 'looking-for-a-role',
    label: 'Looking for a role',
    heading: 'LinkedIn messages for job seekers',
    intro:
      'Write to a founder, a CTO or a hiring manager in three sentences: hello, what you’re looking for, one question. The lines were written by a person, not an AI, and nothing you type leaves your browser.',
    title: 'LinkedIn messages for job seekers | Cold DM Builder',
    description:
      'Short LinkedIn messages to founders, CTOs and hiring managers when you’re looking for a role. Written by a person, not an AI. Free, no account.',
    examples: [
      {
        relationship: 'new',
        opener: "this is a cold message, but at least it's a short one.",
        context: "I'm looking for {a:role} role at {company_type}.",
        ask: "Do you know anyone who's hiring for that right now?",
      },
      {
        relationship: 'known',
        opener: "I hope you don't mind a quick note after all this time.",
        context: "I'm looking for my next role as {a:role}.",
        ask: "If you hear of anything, I'd be grateful if you thought of me.",
      },
    ],
  },
  {
    purposeId: 'hiring',
    slug: 'hiring',
    label: 'Hiring',
    heading: 'LinkedIn messages to candidates',
    intro:
      'Tell a candidate who’s hiring, what for, and ask one question. The lines were written by a person, not an AI, and nothing you type leaves your browser.',
    title: 'LinkedIn messages to candidates | Cold DM Builder',
    description:
      'Short LinkedIn messages and connection requests to candidates, for founders and hiring managers. Written by a person, not an AI. Free, no account.',
    examples: [
      {
        relationship: 'new',
        opener: "I'll keep this short, because you probably get a lot of these.",
        context: "We're hiring {a:role} at {company}.",
        ask: "Would you be open to a quick chat, even if you're happy where you are?",
      },
      {
        relationship: 'known',
        opener: 'something came up and I thought of you.',
        context: "I'm looking for {a:role} to join us at {company}.",
        ask: 'Should I send you the details?',
      },
    ],
  },
  {
    purposeId: 'reconnect',
    slug: 'reconnecting',
    label: 'Reconnecting',
    heading: 'LinkedIn messages to reconnect with someone',
    intro:
      'Say hello to someone you’ve lost touch with, without a favour to ask. The lines were written by a person, not an AI, and nothing you type leaves your browser.',
    title: 'LinkedIn messages to reconnect with someone | Cold DM Builder',
    description:
      'Short LinkedIn messages to someone you haven’t talked to in a while. No favour, only a hello. Written by a person, not an AI. Free, no account.',
    examples: [
      {
        relationship: 'known',
        opener: "I realised we haven't talked in far too long.",
        context: 'No agenda, I just wanted to say hello.',
        ask: 'What are you working on these days?',
      },
      {
        relationship: 'known',
        opener: "we've lost touch, and I'd like to fix that.",
        context: "There's no favour coming, I promise.",
        ask: 'How are things on your side?',
      },
    ],
  },
  {
    purposeId: 'services',
    slug: 'offering-services',
    label: 'Offering services',
    heading: 'LinkedIn messages to potential clients',
    intro:
      'For freelancers and consultants: say what you do in one line, then ask if it’s useful. There’s no AI in the app: shuffle ready-made lines, change any of them to sound like you, and nothing you type leaves your browser.',
    title: 'LinkedIn messages to potential clients | Cold DM Builder',
    description:
      'Short LinkedIn messages to potential clients, for freelancers and consultants. Shuffle ready-made lines and make them yours. Free, no account.',
    examples: [
      {
        relationship: 'new',
        opener: "we haven't met, so here's the short version.",
        context: "I {service}, and I'm taking on new clients.",
        ask: 'Is that something you could use right now, or is it not on your radar?',
      },
      {
        relationship: 'known',
        opener: 'quick update from me.',
        context: 'These days I {service}.',
        ask: "If that's ever useful to you, or to someone you know, I'd love to hear about it.",
      },
    ],
  },
  {
    purposeId: 'followup',
    slug: 'following-up',
    label: 'Following up',
    heading: 'LinkedIn follow-up messages after no reply',
    intro:
      'A short second message that doesn’t make anyone feel guilty for being quiet. The lines were written by a person, not an AI, and nothing you type leaves your browser.',
    title: 'LinkedIn follow-up messages after no reply | Cold DM Builder',
    description:
      'Short follow-up messages for LinkedIn when your first one got no reply. Written by a person, not an AI. Free, no account.',
    examples: [
      {
        relationship: 'new',
        opener: 'following up on my note in case it got buried.',
        context: "My first message is right above, so I won't repeat it.",
        ask: "If it's not for you, a quick no is completely fine.",
      },
      {
        relationship: 'new',
        opener: "one more try, and I'll keep it short.",
        context: 'What I asked still stands.',
        ask: 'Is it worth trying you again later, or should I leave it there?',
      },
    ],
  },
  {
    purposeId: 'connected',
    slug: 'just-connected',
    label: 'Just connected',
    heading: 'First messages to a new LinkedIn connection',
    intro:
      'Say hello to someone you’ve just connected with, before you both forget why. The lines were written by a person, not an AI, and nothing you type leaves your browser.',
    title: 'First messages to a new LinkedIn connection | Cold DM Builder',
    description:
      'What to write to someone you’ve just connected with on LinkedIn: a short first hello. Written by a person, not an AI. Free, no account.',
    examples: [
      {
        relationship: 'new',
        opener: 'thanks for connecting.',
        context: 'A bit about me: I {service}.',
        ask: 'What are you working on these days?',
      },
      {
        relationship: 'new',
        opener: "it'd be a shame to connect and never say a word, so hello.",
        context: "I like to know a bit about the people I'm connected to.",
        ask: 'How did you end up doing what you do?',
      },
    ],
  },
  {
    purposeId: 'intro',
    slug: 'asking-for-an-intro',
    label: 'Asking for an intro',
    heading: 'LinkedIn messages that ask for an intro',
    intro:
      'Name the person, say what you want to talk about, and make it easy to say no. There’s no AI in the app: shuffle ready-made lines, change any of them to sound like you, and nothing you type leaves your browser.',
    title: 'LinkedIn messages that ask for an intro | Cold DM Builder',
    description:
      'Short LinkedIn messages that ask someone to introduce you to a person they may know. Shuffle ready-made lines and make them yours. Free, no account.',
    examples: [
      {
        relationship: 'new',
        opener: "we've never spoken, so feel free to say no to this.",
        context: 'I want to ask {target} about {reason}, and I thought you might know them.',
        ask: 'Would you be comfortable introducing us, or is there a better way to go about it?',
      },
      {
        relationship: 'known',
        opener: 'I have a small favour to ask.',
        context: "I'd love to talk to {target} about {reason}.",
        ask: 'If you think it makes sense, would you be up for a quick intro?',
      },
    ],
  },
  {
    purposeId: 'thanks',
    slug: 'thank-you-after-interview',
    label: 'Thanks after a call',
    heading: 'Thank-you messages after an interview or a call',
    intro:
      'Say thanks, mention what you talked about, and leave it easy to reply. There’s no AI in the app: shuffle ready-made lines, change any of them to sound like you, and nothing you type leaves your browser.',
    title: 'Thank-you messages after an interview | Cold DM Builder',
    description:
      'Short thank-you messages for LinkedIn after a job interview or a call. Shuffle ready-made lines and make them yours. Free, no account.',
    examples: [
      {
        relationship: 'known',
        opener: 'thanks for taking the time to talk to me.',
        context: 'What you said about {topic} stuck with me.',
        ask: "If any questions come up on your side, I'm happy to answer them.",
      },
      {
        relationship: 'known',
        opener: 'thank you for being so open with me.',
        context: 'I learned a lot from talking to you.',
        ask: 'What would be a good next step from here?',
      },
    ],
  },
]

export function pageFor(purposeId: PurposeId): PurposePage {
  const page = PAGES.find((candidate) => candidate.purposeId === purposeId)
  if (!page) throw new Error(`There is no page for the purpose "${purposeId}".`)
  return page
}

// The page at an address, or null for the home page. `base` is where the app is served, with a slash at the end.
export function pageAt(pathname: string, base: string): PurposePage | null {
  if (!pathname.startsWith(base)) return null
  const slug = pathname
    .slice(base.length)
    .replace(/index\.html$/, '')
    .replace(/\/$/, '')
  return PAGES.find((page) => page.slug === slug) ?? null
}

export function pageExamples(page: PurposePage): Example[] {
  return page.examples.map((lines) => makeExample(page.purposeId, lines))
}

export interface LineGroup {
  title: string
  // Filled in with the same made-up details as the examples
  lines: { text: string; note: string | null }[]
}

function onlyFor(relationship: Relationship): string {
  return `${RELATIONSHIPS.find(({ value }) => value === relationship)?.label} only`
}

// Every built-in line of the page's purpose, to read before answering anything
export function pageLines(page: PurposePage): LineGroup[] {
  const purpose = PURPOSES.find(({ id }) => id === page.purposeId) ?? PURPOSES[0]
  const fields = exampleFields(purpose)
  const group = (title: string, lines: Line[]): LineGroup => ({
    title,
    lines: lines.map(({ text, only, dmOnly }) => ({
      text: fillLine(text, fields, guessArticle(fields.role)) ?? text,
      // A purpose for direct messages only has nothing to tell apart
      note: only ? onlyFor(only) : dmOnly && purpose.format !== 'dm' ? 'Direct messages only' : null,
    })),
  })
  const openers = purpose.relationship
    ? [group('Openers', purpose.openers[purpose.relationship])]
    : RELATIONSHIPS.map(({ value, label }) => group(`Openers: ${label.toLowerCase()}`, purpose.openers[value]))
  return [...openers, group('Context lines', purpose.context), group('Asks', purpose.ask)]
}
