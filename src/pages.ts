import {
  type Format,
  type Line,
  PURPOSES,
  type PurposeId,
  RELATIONSHIPS,
  REQUEST_FROM_ONLY,
  type Relationship,
} from './content'
import { fillLine, guessArticle } from './lib/builder'
import { type Example, type ExampleLines, exampleFields, makeExample } from './lib/example'

// Each purpose has an address of its own, with its own title and preview image: /cold-dm-builder/hiring/
// Connection requests have one too, for every purpose that can be sent as one.
// The build writes them (see scripts/purpose-pages.ts), and the app reads the address to know where it is.

interface PageText {
  // Part of the address. People share it, so it should never change.
  slug: string
  // The name of the page in links to it
  label: string
  heading: string
  intro: string
  // For search results and link previews
  title: string
  description: string
}

export interface PurposePage extends PageText {
  purposeId: PurposeId
  examples: ExampleLines[]
}

// About a kind of message, not a purpose, so the purpose is still a question there
export interface RequestPage extends PageText {
  purposeId: null
  examples: (ExampleLines & { purposeId: PurposeId })[]
}

export type Page = PurposePage | RequestPage

export const HOME = {
  title: 'Cold DM Builder: short LinkedIn messages, no AI',
  heading: 'Cold DM Builder',
  intro:
    'You know who to write to, but not how to start. Get a short LinkedIn message from ready-made lines, shuffle and change it until it sounds like you, and copy it. It’s free, there’s no AI in the app, and nothing you type leaves your browser.',
  // Follows "I’m Alex Kadyrov.", which has a link in it: see src/components/home-about.tsx
  story:
    'I made this for my own job search, and then added the other messages that are easy to put off: a follow-up, a thank-you, a hello after years of silence.',
  reasons: [
    {
      title: 'You don’t start from an empty chat',
      text: 'The first line is the hardest one to write. Answer a few short questions and you get a whole message. Changing a line is easier than inventing it.',
    },
    {
      title: 'You choose every line',
      text: 'Nothing is generated. You read each line before you use it, swap the ones you’d never say, and rewrite the rest in your own words.',
    },
    {
      title: 'It stays short',
      text: 'A hello, one line about what you want, and one question. It’s quick to read on a phone, and easy to answer, even with a no.',
    },
  ],
  questions: [
    { title: 'Is it free?', text: 'Yes. There’s no account, and the source is open.' },
    {
      title: 'Does it use AI?',
      text: 'Not in the app. It picks from a list of ready-made lines and fills in your details.',
    },
    {
      title: 'Does it send messages for me?',
      text: 'No. You copy the message and send it yourself on LinkedIn.',
    },
    {
      title: 'What happens to what I type?',
      text: 'It stays in your browser. Your details and your own lines are saved there for next time, but not the names of the people you write to. The site counts visits and a few clicks, never what you type.',
    },
    {
      title: 'Won’t everyone send the same message?',
      // src/pages.test.ts checks the number
      text: 'The built-in lines make 2,759 different messages, and new ones stay away from the last 10 you copied. You can also add lines of your own, which nobody else has.',
    },
    {
      title: 'Will I get more replies?',
      text: 'I don’t know, and I have no numbers to show you. It helps you write the message. The answer is up to them.',
    },
  ],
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
      'Say hello to someone you’ve just connected with, before you both forget why. There’s no AI in the app: shuffle ready-made lines, change any of them to sound like you, and nothing you type leaves your browser.',
    title: 'First messages to a new LinkedIn connection | Cold DM Builder',
    description:
      'What to write after a LinkedIn connection request is accepted, yours or theirs. Shuffle ready-made lines and make them yours. Free, no account.',
    examples: [
      {
        relationship: 'new',
        requestFrom: 'me',
        opener: 'thanks for accepting.',
        context: "I sent the request because I'd like to know more people in your line of work.",
        ask: 'What are you working on these days?',
      },
      {
        relationship: 'new',
        requestFrom: 'them',
        opener: 'thanks for the invite.',
        context: 'A bit about me: I {service}.',
        ask: 'What brought you to my profile?',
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
  {
    purposeId: 'recommend',
    slug: 'asking-for-a-recommendation',
    label: 'Asking for a recommendation',
    heading: 'Messages that ask for a LinkedIn recommendation',
    intro:
      'Say what you worked on together and what they could mention, so they don’t start from a blank page. There’s no AI in the app: shuffle ready-made lines, change any of them to sound like you, and nothing you type leaves your browser.',
    title: 'How to ask for a LinkedIn recommendation | Cold DM Builder',
    description:
      'Short messages that ask someone you’ve worked with for a LinkedIn recommendation. Shuffle ready-made lines and make them yours. Free, no account.',
    examples: [
      {
        relationship: 'known',
        opener: 'I have a small favour to ask.',
        context: 'I really enjoyed working with you on {project}.',
        ask: 'Would you write me a short LinkedIn recommendation, maybe with a line about {highlight}?',
      },
      {
        relationship: 'known',
        opener: "quick favour, and it's fine to say no.",
        context: "I'd rather people heard about my work from you than from me.",
        ask: 'Could you write me a LinkedIn recommendation, and would it help if I sent a few points to start from?',
      },
    ],
  },
]

export const REQUEST_PAGE: RequestPage = {
  purposeId: null,
  // No number in it, because LinkedIn can change the limit and the address has to stay
  slug: 'connection-request',
  label: 'Connection requests',
  heading: 'LinkedIn connection request messages',
  intro:
    'A hello, what it’s about and one question, in 200 characters, or 300 with LinkedIn Premium. Their name and your sign-off count too. There’s no AI in the app: shuffle ready-made lines that fit, change any of them to sound like you, and nothing you type leaves your browser.',
  title: 'LinkedIn connection request messages | Cold DM Builder',
  description:
    'LinkedIn connection request messages that fit in 200 characters, with the name and the sign-off. Shuffle ready-made lines and make them yours. Free, no account.',
  // Two for each purpose that can be a connection request, in the order of PURPOSES. All of them fit without Premium.
  examples: [
    {
      purposeId: 'role',
      relationship: 'new',
      opener: "doors don't open by themselves, so I'm knocking.",
      context: "I'm looking for my next role as {a:role}.",
      ask: 'Is your team looking for anyone like that, now or soon?',
    },
    {
      purposeId: 'role',
      relationship: 'known',
      opener: "it's been a while.",
      context: "I'm looking for {a:role} role at {company_type}.",
      ask: "If you hear of anything, I'd be grateful if you thought of me.",
    },
    {
      purposeId: 'hiring',
      relationship: 'new',
      opener: "we haven't met, but your profile stood out.",
      context: "We're hiring {a:role} at {company}.",
      ask: "Would you be open to a quick chat, even if you're happy where you are?",
    },
    {
      purposeId: 'hiring',
      relationship: 'known',
      opener: "we haven't talked in ages, but I thought of you for this.",
      context: 'We have an opening for {a:role} at {company}.',
      ask: "Not sure you're looking, but if you are, I'd love to talk.",
    },
    {
      purposeId: 'reconnect',
      relationship: 'known',
      opener: "it's been a while.",
      context: "I've been meaning to write to you, and today I finally did.",
      ask: "What's new since we last talked?",
    },
    {
      purposeId: 'reconnect',
      relationship: 'known',
      opener: 'long time no talk.',
      context: 'No agenda, I just wanted to say hello.',
      ask: "What's keeping you busy these days?",
    },
    {
      purposeId: 'services',
      relationship: 'new',
      opener: "we haven't met, so I'll be brief.",
      context: 'I {service}.',
      ask: 'Is that something you need right now?',
    },
    {
      purposeId: 'services',
      relationship: 'known',
      opener: 'quick update from me.',
      context: 'These days I {service}.',
      ask: 'No pressure at all, I just wanted you to know in case it comes up.',
    },
    {
      purposeId: 'intro',
      relationship: 'new',
      opener: 'a short one from a stranger.',
      context: "I'm trying to reach {target}.",
      ask: 'Do you know them well enough to introduce us?',
    },
    {
      purposeId: 'intro',
      relationship: 'known',
      opener: 'I have a small favour to ask.',
      context: "I'd love to talk to {target} about {reason}.",
      ask: 'Could you introduce us?',
    },
  ],
}

// Every page but the home page, in the order of the links to them
export const ALL_PAGES: Page[] = [...PAGES, REQUEST_PAGE]

export function pageFor(purposeId: PurposeId): PurposePage {
  const page = PAGES.find((candidate) => candidate.purposeId === purposeId)
  if (!page) throw new Error(`There is no page for the purpose "${purposeId}".`)
  return page
}

// The page at an address, or null for the home page. `base` is where the app is served, with a slash at the end.
export function pageAt(pathname: string, base: string): Page | null {
  if (!pathname.startsWith(base)) return null
  const slug = pathname
    .slice(base.length)
    .replace(/index\.html$/, '')
    .replace(/\/$/, '')
  return ALL_PAGES.find((page) => page.slug === slug) ?? null
}

// Whether the page is still about the message being written. `asking` is while the purpose is being asked: on the page
// for connection requests, a saved purpose that cannot be one is about to be replaced.
export function pageFits(page: Page, purposeId: PurposeId, format: Format, asking: boolean): boolean {
  if (page.purposeId) return page.purposeId === purposeId
  return asking || format === 'request'
}

export function pageExamples(page: Page): Example[] {
  if (page.purposeId) return page.examples.map((lines) => makeExample(page.purposeId, lines))
  return page.examples.map((lines) => makeExample(lines.purposeId, lines))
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
    lines: lines.map(({ text, only, requestFrom, dmOnly }) => ({
      text: fillLine(text, fields, guessArticle(fields.role)) ?? text,
      // A purpose for direct messages only has nothing to tell apart
      note: only
        ? onlyFor(only)
        : requestFrom
          ? REQUEST_FROM_ONLY[requestFrom]
          : dmOnly && purpose.format !== 'dm'
            ? 'Direct messages only'
            : null,
    })),
  })
  const openers = purpose.relationship
    ? [group('Openers', purpose.openers[purpose.relationship])]
    : RELATIONSHIPS.map(({ value, label }) => group(`Openers: ${label.toLowerCase()}`, purpose.openers[value]))
  return [...openers, group('Context lines', purpose.context), group('Asks', purpose.ask)]
}
