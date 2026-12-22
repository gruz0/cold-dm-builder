// The lines the builder picks from. This file is the source of truth for them.
// Every line is one sentence that a person could type in a chat. Read new ones out loud first.

export type Relationship = 'new' | 'known'
export type Format = 'dm' | 'request'
export type PurposeId = 'role' | 'hiring' | 'reconnect' | 'services' | 'followup'
export type FieldId = 'role' | 'companyType' | 'company' | 'service' | 'signature'
export type Fields = Record<FieldId, string>

export interface Line {
  text: string
  // Set when the line only makes sense for one relationship (the openers are split by relationship already)
  only?: Relationship
  // Set when the line assumes the two of you are already connected, so it cannot open a connection request
  dmOnly?: boolean
}

interface FieldSpec {
  id: FieldId
  label: string
  placeholder: string
  hint?: string
}

export interface Purpose {
  id: PurposeId
  label: string
  // Who it is for, shown when picking a purpose
  description: string
  // What the user fills in for this purpose, in display order. The sign-off comes last.
  fields: FieldSpec[]
  // Set when the purpose only makes sense for one relationship; the control is then hidden
  relationship?: Relationship
  // Set when the purpose only works in one format; the control is then hidden
  format?: Format
  openers: Record<Relationship, Line[]>
  context: Line[]
  ask: Line[]
}

// Which saved field fills each placeholder. {a:role} is the role with "a" or "an" in front.
export const PLACEHOLDER_FIELDS: Record<string, FieldId> = {
  role: 'role',
  'a:role': 'role',
  company_type: 'companyType',
  company: 'company',
  service: 'service',
}

export const RELATIONSHIPS: { value: Relationship; label: string; description: string }[] = [
  { value: 'new', label: 'Never talked', description: 'You have never exchanged messages with them.' },
  { value: 'known', label: 'Talked before', description: 'You know each other, even if it was a while ago.' },
]

export const FORMATS: { value: Format; label: string }[] = [
  { value: 'dm', label: 'Direct message' },
  {
    value: 'request',
    label: 'Connection request',
  },
]

// What each field is called when a note asks the user to fill it in
export const FIELD_NOTE_NAMES: Record<FieldId, string> = {
  role: 'your role',
  companyType: 'the kind of company',
  company: 'your company',
  service: 'what you do',
  signature: 'your name for the sign-off',
}

// The closing lines to pick from, for every purpose. The user adds their own next to these.
export const SIGNOFFS = ['Best regards,', 'Best,', 'Kind regards,', 'Thanks,', 'Thank you,', 'Cheers,']

// Shown as placeholder text in the empty P.S. list. They are examples, never data.
export const PS_EXAMPLES = [
  'P.S. Two of my three cats are named Cache and Check.',
  "P.S. I wrote my first line of code around 2000, and I still haven't got bored of it.",
]

const signature: FieldSpec = {
  id: 'signature',
  label: 'Your name for the sign-off (optional)',
  placeholder: 'Alex',
  hint: 'Goes on its own line under the sign-off, such as “Best,”.',
}

const t = (text: string, flags: Omit<Line, 'text'> = {}): Line => ({ text, ...flags })

export const PURPOSES: Purpose[] = [
  {
    id: 'role',
    label: 'Looking for a role',
    description: 'For job seekers writing to founders, CEOs, CTOs and hiring managers.',
    fields: [
      { id: 'role', label: 'Role you’re looking for', placeholder: 'founding engineer' },
      {
        id: 'companyType',
        label: 'Kind of company',
        placeholder: 'an early-stage startup',
        hint: 'Include “a” or “an”.',
      },
      signature,
    ],
    openers: {
      new: [
        t("we've been connected for ages without a single message, so let's fix that.", { dmOnly: true }),
        t("we're connected here but have never actually talked.", { dmOnly: true }),
        t("we've never spoken, so I'll keep it short."),
        t("we're connected but haven't talked before, so hello.", { dmOnly: true }),
        t("this is a cold message, but at least it's a short one."),
        t('no pitch deck and no booking link, just one question.'),
        t("fair warning: this is a job-search message, but I'll keep it to three sentences."),
        t(
          "I'm not sure I'm the right fit for what you're working on, but doors don't open by themselves, so I'm knocking.",
        ),
        t(
          "doors don't open by themselves, so I'm knocking, even though I'm not sure I'm a fit for anything on your side.",
        ),
        t("I'll skip the small talk, since we've never spoken."),
        t("quick one, and I promise it's not a sales pitch."),
        t("this one's a job-search message, so feel free to skim."),
      ],
      known: [
        t("it's been a while."),
        t('long time no talk.'),
        t("we haven't talked in ages, so here's a quick hello."),
        t("it's been ages, so I'll get straight to the point."),
        t("I hope you don't mind a quick note after all this time."),
      ],
    },
    context: [
      t("I'm looking for {a:role} role at {company_type}."),
      t("I'm looking for my next role, ideally {a:role} job at {company_type}."),
      // "Back" implies they knew you were employed before
      t("I'm back on the market and looking for {a:role} role.", { only: 'known' }),
      t("I'm looking for my next role as {a:role}."),
      t("I'm job hunting, and {a:role} role at {company_type} is what I'm after."),
      t("I'm on the lookout for {a:role} role at {company_type}."),
      t("I'm looking for my next role, and {a:role} job at {company_type} is the one I want."),
    ],
    ask: [
      t("If you're hiring, or know a founder who is, I'd love to hear about it."),
      t("If you hear of anything, I'd be grateful if you thought of me."),
      t("If you're building something and need another pair of hands, or know someone who does, I'd love to chat."),
      t("If that's something you need now or later, or you know someone who does, let me know."),
      t("Do you know anyone who's hiring for that right now?"),
      t("If a name comes to mind, I'd really appreciate an intro."),
      t('Who would you talk to first, if you were me?'),
    ],
  },
  {
    id: 'hiring',
    label: 'Hiring',
    description: 'For founders and hiring managers writing to a candidate.',
    fields: [
      { id: 'role', label: 'Role you’re hiring for', placeholder: 'product designer' },
      { id: 'company', label: 'Your company', placeholder: 'Acme' },
      signature,
    ],
    openers: {
      new: [
        t("we haven't met, but your profile stood out."),
        t("this is a cold message, but at least it's a short one."),
        t("we're connected here but have never actually talked.", { dmOnly: true }),
        t("I'll keep this short, because I know you probably get a lot of these."),
      ],
      known: [
        t("it's been a while."),
        t('long time no talk.'),
        t("we haven't talked in ages, and you were the first person I thought of for this."),
      ],
    },
    context: [
      t("We're hiring {a:role} at {company}."),
      t("I'm building {company} and looking for {a:role}."),
      t('{company} needs {a:role}, and your background looks like a close fit.'),
    ],
    ask: [
      t("Not sure you're looking, but if you are, I'd love to talk."),
      t("Would you be open to a quick chat, even if you're happy where you are?"),
      t("If it's not for you, I'd be grateful if you passed it to someone it might suit."),
      t("If you're curious, I'm happy to share more, and if not, no hard feelings."),
    ],
  },
  {
    id: 'reconnect',
    label: 'Reconnecting',
    description: 'No ask, only restarting the conversation with someone you have talked to.',
    fields: [signature],
    // No ask, only restarting the conversation, so it can only be for someone you have talked to
    relationship: 'known',
    openers: {
      new: [],
      known: [t("it's been a while."), t('long time no talk.'), t("I realised we haven't talked in far too long.")],
    },
    context: [
      t('No agenda, I just wanted to say hello.'),
      t("I've been catching up with people I lost touch with, and you were near the top of the list."),
    ],
    ask: [
      t('What are you working on these days?'),
      t('How are things on your side?'),
      t("Happy to catch up properly too, if you're up for a call."),
    ],
  },
  {
    id: 'services',
    label: 'Offering services',
    description: 'For freelancers and consultants writing to potential clients.',
    fields: [
      {
        id: 'service',
        label: 'What you do',
        placeholder: 'help early-stage founders ship their first product',
        hint: 'Finishes the sentence “I …”, so start with a verb.',
      },
      signature,
    ],
    openers: {
      new: [
        t("we're connected here but have never actually talked.", { dmOnly: true }),
        t("we've never spoken, so I'll keep it short."),
        t("this is a cold message, but at least it's a short one."),
        t('no pitch deck and no booking link, just one question.'),
        t("fair warning: this is a sales message, but I'll keep it to three sentences."),
      ],
      known: [
        t("it's been a while."),
        t('long time no talk.'),
        t("we haven't talked in ages, so here's a quick hello."),
      ],
    },
    context: [
      t('I {service}.'),
      t('These days I {service}.'),
      // News to someone who knew you before
      t("I've gone independent, and these days I {service}.", { only: 'known' }),
    ],
    ask: [
      t("Is that something you're dealing with right now, or not on your radar?"),
      t("If that's ever useful to you, or to someone you know, I'd love to hear about it."),
      t("If it's not for you, I'd be grateful if you passed my name to someone it might suit."),
      t('No pressure at all, I just wanted you to know in case it comes up.'),
    ],
  },
  {
    id: 'followup',
    label: 'Following up',
    description: 'A short second message when your first one got no reply.',
    fields: [signature],
    // They have not answered, so no opener can assume a conversation
    relationship: 'new',
    // An unanswered connection request leaves nowhere to send a second message
    format: 'dm',
    // The app does not know what the first message said, so no line refers to its content
    openers: {
      new: [
        t('following up on my note in case it got buried.'),
        t('just bumping this up your inbox.'),
        t("one more try, and I'll keep it short."),
      ],
      known: [],
    },
    context: [
      t("I'm still keen to hear what you think."),
      t('What I asked still stands.'),
      t("I didn't want one missed message to be the end of it."),
    ],
    ask: [
      t("No worries at all if the timing's wrong."),
      t("If it's not for you, a quick no is completely fine."),
      t('Is it worth trying you again later, or should I leave it there?'),
    ],
  },
]
