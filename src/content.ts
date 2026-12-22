// The lines the builder picks from. This file is the source of truth for them.
// Every line is one sentence that a person could type in a chat. Read new ones out loud first.

export type Relationship = 'new' | 'known'
export type Format = 'dm' | 'request'
// Who asked to connect, for a purpose about someone who is newly connected
export type RequestSender = 'them' | 'me'
export type RequestFrom = RequestSender | 'unsure'
export type PurposeId =
  | 'role'
  | 'hiring'
  | 'reconnect'
  | 'services'
  | 'followup'
  | 'connected'
  | 'intro'
  | 'thanks'
  | 'recommend'
// Kept in the browser between visits
export type DetailId = 'role' | 'companyType' | 'company' | 'service' | 'signature'
// Typed for each message and never saved, because they can name someone else or say what was talked about
// or worked on
export type MessageFieldId = 'target' | 'reason' | 'topic' | 'project' | 'highlight'
export type FieldId = DetailId | MessageFieldId
// The role for "Hiring" is saved apart from the one they are looking for. src/lib/role.ts picks the right one.
export type SavedFields = Record<DetailId | 'hiringRole', string>
export type MessageFields = Record<MessageFieldId, string>
export type Fields = Record<DetailId | MessageFieldId, string>

export const EMPTY_MESSAGE_FIELDS: MessageFields = { target: '', reason: '', topic: '', project: '', highlight: '' }

export function isMessageField(field: FieldId): field is MessageFieldId {
  return Object.hasOwn(EMPTY_MESSAGE_FIELDS, field)
}

export interface Line {
  text: string
  // Set when the line only makes sense for one relationship (the openers are split by relationship already)
  only?: Relationship
  // Set when the line only makes sense when they, or you, sent the connection request
  requestFrom?: RequestSender
  // Set when the line assumes the two of you are already connected, so it cannot open a connection request
  dmOnly?: boolean
}

interface FieldSpec {
  id: FieldId
  label: string
  placeholder: string
  hint?: string
  // A piece of a message with the field in it, shown while they type, so that an answer that does not fit is easy to see
  reads?: string
  // What a note calls it, when that is not the name in FIELD_NOTE_NAMES
  noteName?: string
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
  // Set when some lines depend on who sent the connection request, so it is asked
  asksRequestFrom?: boolean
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
  target: 'target',
  reason: 'reason',
  topic: 'topic',
  project: 'project',
  highlight: 'highlight',
}

export const RELATIONSHIPS: { value: Relationship; label: string; description: string }[] = [
  { value: 'new', label: 'Never talked', description: 'You have never exchanged messages with them.' },
  { value: 'known', label: 'Talked before', description: 'You know each other, even if it was a while ago.' },
]

// "Not sure" leaves only the lines that work either way
export const REQUEST_FROM: { value: RequestFrom; label: string; description: string }[] = [
  { value: 'them', label: 'They did', description: 'They asked to connect, and you accepted.' },
  { value: 'me', label: 'I did', description: 'You asked to connect, and they accepted.' },
  { value: 'unsure', label: 'Not sure', description: 'You’ll get lines that work either way.' },
]

// Above an example that is for one of them
export const REQUEST_FROM_NOTES: Record<RequestSender, string> = {
  them: 'They sent the request',
  me: 'You sent the request',
}

// Beside a line that is for one of them
export const REQUEST_FROM_ONLY: Record<RequestSender, string> = {
  them: 'Only if they sent the request',
  me: 'Only if you sent the request',
}

// The same as a choice, for a line of your own
export const REQUEST_FROM_SCOPES: { value: RequestFrom; label: string }[] = [
  { value: 'unsure', label: 'Works whoever sent the request' },
  { value: 'them', label: REQUEST_FROM_ONLY.them },
  { value: 'me', label: REQUEST_FROM_ONLY.me },
]

export const FORMATS: { value: Format; label: string }[] = [
  { value: 'dm', label: 'Direct message' },
  {
    value: 'request',
    label: 'Connection request',
  },
]

// What each field is called when a note asks the user to fill it in
const FIELD_NOTE_NAMES: Record<FieldId, string> = {
  role: 'your role',
  companyType: 'the kind of company',
  company: 'your company',
  service: 'what you do',
  target: 'who you want to meet',
  reason: 'what you want to talk about',
  topic: 'what you talked about',
  project: 'what you worked on together',
  highlight: 'what they could mention',
  signature: 'your name for the sign-off',
}

export function fieldNoteName(field: FieldId, purpose: Purpose): string {
  return purpose.fields.find(({ id }) => id === field)?.noteName ?? FIELD_NOTE_NAMES[field]
}

// The closing lines to pick from, for every purpose. The user adds their own next to these.
export const SIGNOFFS = ['Best regards,', 'Best,', 'Kind regards,', 'Thanks,', 'Thank you,', 'Cheers,']

// Shown as placeholder text in the empty P.S. list. They are examples, never data.
export const PS_EXAMPLES = [
  'P.S. Two of my three cats are named Cache and Check.',
  "P.S. I wrote my first line of code around 2000, and I still haven't got bored of it.",
]

const service: FieldSpec = {
  id: 'service',
  label: 'What you do',
  placeholder: 'help early-stage founders ship their first product',
  hint: 'Finishes the sentence “I …”, so start with a verb.',
  reads: 'I {service}',
}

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
      { id: 'role', label: 'Role you’re looking for', placeholder: 'founding engineer', reads: '{a:role}' },
      {
        id: 'companyType',
        label: 'Kind of company (optional)',
        placeholder: 'an early-stage startup',
        hint: 'Include “a” or “an” if it needs one.',
        reads: 'a role at {company_type}',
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
        t('no pitch deck and no booking link, just a short note.'),
        t("fair warning: this is a job-search message, but I'll keep it to three sentences."),
        t("doors don't open by themselves, so I'm knocking."),
        t("I'll skip the small talk, since we've never spoken."),
        t("quick one, and I promise it's not a sales pitch."),
        t("this one's a job-search message, so feel free to skim."),
        t('a short message felt better than another application form.'),
      ],
      known: [
        t("it's been a while."),
        t('long time no talk.'),
        t("we haven't talked in ages, so here's a quick hello."),
        t("it's been ages, so I'll get straight to the point."),
        t("I hope you don't mind a quick note after all this time."),
        // Says nothing about time, for someone you talked to recently
        t('I have a small favour to ask.'),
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
      t("If someone who's hiring comes to mind, I'd really appreciate an intro."),
      t('Who would you talk to first, if you were me?'),
      t('Is your team looking for anyone like that, now or soon?'),
      t("If there's nothing right now, a quick no is just as helpful."),
    ],
  },
  {
    id: 'hiring',
    label: 'Hiring',
    description: 'For founders and hiring managers writing to a candidate.',
    fields: [
      {
        id: 'role',
        label: 'Role you’re hiring for',
        placeholder: 'product designer',
        reads: '{a:role}',
        noteName: 'the role you’re hiring for',
      },
      { id: 'company', label: 'Your company', placeholder: 'Acme' },
      signature,
    ],
    openers: {
      new: [
        t("we haven't met, but your profile stood out."),
        t("this is a cold message, but at least it's a short one."),
        t("we're connected here but have never actually talked.", { dmOnly: true }),
        t("I'll keep this short, because you probably get a lot of these."),
        t("fair warning: this is a hiring message, but it's a short one."),
      ],
      known: [
        t("it's been a while."),
        t('long time no talk.'),
        t("we haven't talked in ages, but I thought of you for this."),
        t('something came up and I thought of you.'),
      ],
    },
    context: [
      t("We're hiring {a:role} at {company}."),
      t("I'm looking for {a:role} to join us at {company}."),
      t('We have an opening for {a:role} at {company}.'),
      t('{company} needs {a:role}, and your background looks like a close fit.'),
    ],
    ask: [
      t("Not sure you're looking, but if you are, I'd love to talk."),
      t("Would you be open to a quick chat, even if you're happy where you are?"),
      t("If it's not for you, I'd be grateful if you passed it to someone it might suit."),
      t("If you're curious, I'm happy to share more, and if not, no hard feelings."),
      t('Should I send you the details?'),
    ],
  },
  {
    id: 'reconnect',
    label: 'Reconnecting',
    description: 'No favour, only restarting the conversation with someone you have talked to.',
    fields: [signature],
    // No favour, only restarting the conversation, so it can only be for someone you have talked to
    relationship: 'known',
    openers: {
      new: [],
      known: [
        t("it's been a while."),
        t('long time no talk.'),
        t("I realised we haven't talked in far too long."),
        t("we've lost touch, and I'd like to fix that."),
      ],
    },
    context: [
      t('No agenda, I just wanted to say hello.'),
      t("I've been catching up with people I used to talk to, and you came to mind."),
      t("I've been meaning to write to you, and today I finally did."),
      t("There's no favour coming, I promise."),
      t('I sometimes overthink starting conversations.'),
    ],
    ask: [
      t('What are you working on these days?'),
      t('How are things on your side?'),
      t("If you're up for a call sometime, I'd love to catch up properly."),
      t("What's new since we last talked?"),
      t("What's keeping you busy these days?"),
      t('How have you been?'),
    ],
  },
  {
    id: 'services',
    label: 'Offering services',
    description: 'For freelancers and consultants writing to potential clients.',
    fields: [service, signature],
    openers: {
      new: [
        t("we're connected here but have never actually talked.", { dmOnly: true }),
        t("we've never spoken, so I'll keep it short."),
        t("this is a cold message, but at least it's a short one."),
        t('no pitch deck and no booking link, just a short note.'),
        t("fair warning: this is a sales message, but I'll keep it to three sentences."),
        t("we haven't met, so here's the short version."),
        // Short, so that a connection request still fits with the rest of the message
        t("we haven't met, so I'll be brief."),
        t('a short one from a stranger.'),
      ],
      known: [
        t("it's been a while."),
        t('long time no talk.'),
        t("we haven't talked in ages, so here's a quick hello."),
        t('quick update from me.'),
      ],
    },
    context: [
      t('I {service}.'),
      t('These days I {service}.'),
      t("I {service}, and I'm taking on new clients."),
      t('Not sure if this is relevant for you, but I {service}.'),
      // Assumes they knew you before
      t('Not sure if you knew, but these days I {service}.', { only: 'known' }),
    ],
    ask: [
      t('Is that something you could use right now, or is it not on your radar?'),
      t("If that's ever useful to you, or to someone you know, I'd love to hear about it."),
      t("If it's not for you, I'd be grateful if you passed my name to someone it might suit."),
      t('No pressure at all, I just wanted you to know in case it comes up.'),
      // Short, for a connection request
      t('Is that something you need right now?'),
      t('Could you use a hand with that?'),
      t('Want to see a couple of recent examples?'),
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
        t('a quick nudge on my last message.'),
        t("one more try, and I'll keep it short."),
      ],
      known: [],
    },
    context: [
      t("I'm still keen to hear what you think."),
      t('What I asked still stands.'),
      t("I didn't want one missed message to be the end of it."),
      t("My first message is right above, so I won't repeat it."),
      t('I figured it was better to ask twice than to wonder.'),
    ],
    ask: [
      t("No worries at all if the timing's wrong."),
      t("If it's not for you, a quick no is completely fine."),
      t('Is it worth trying you again later, or should I leave it there?'),
      t('Even a one-word reply would help.'),
    ],
  },
  {
    id: 'connected',
    label: 'Just connected',
    description: 'A first hello to someone who is new in your connections.',
    // Some of its lines work without it
    fields: [{ ...service, label: `${service.label} (optional)` }, signature],
    relationship: 'new',
    // You are connected already, so there is no request left to send
    format: 'dm',
    // A line that says who sent the request, or only fits one of them, is marked. The others have to work either way.
    asksRequestFrom: true,
    openers: {
      new: [
        t('thanks for connecting.'),
        t('good to be connected.', { dmOnly: true }),
        t("we're connected now, so here's a proper hello.", { dmOnly: true }),
        t("it'd be a shame to connect and never say a word, so hello."),
        t('nice to meet you here.'),
        t('thanks for the invite.', { requestFrom: 'them' }),
        t('glad you sent the request.', { requestFrom: 'them' }),
        t('thanks for accepting.', { requestFrom: 'me' }),
        t('thanks for saying yes to connecting.', { requestFrom: 'me' }),
        t('I really appreciate you accepting my connection request.', { requestFrom: 'me' }),
      ],
      known: [],
    },
    context: [
      t('I {service}.'),
      t('A bit about me: I {service}.'),
      t("I like to know a bit about the people I'm connected to."),
      t("It's not always easy to start a conversation with new people."),
      t("Don't expect a sales pitch or an offer from me."),
      t("I sent the request because I'd like to know more people in your line of work.", { requestFrom: 'me' }),
    ],
    ask: [
      t('What are you working on these days?'),
      t('How did you end up doing what you do?'),
      t("If there's anything I can help with, just ask."),
      t('What brought you to my profile?', { requestFrom: 'them' }),
      t('How did you come across me?', { requestFrom: 'them' }),
      t('How can I help you?', { requestFrom: 'them' }),
    ],
  },
  {
    id: 'intro',
    label: 'Asking for an intro',
    description: 'For asking someone to introduce you to a person they may know.',
    fields: [
      {
        id: 'target',
        label: 'Who you want to meet',
        placeholder: 'someone on the payments team at Acme',
        hint: 'Finishes the sentence “I’d love to talk to …”. Never saved.',
      },
      {
        id: 'reason',
        label: 'What you want to talk to them about (optional)',
        placeholder: 'how they handle merchant onboarding',
        hint: 'Finishes the sentence “I’d love to talk to them about …”. Never saved.',
      },
      signature,
    ],
    openers: {
      new: [
        t("we're connected here but have never actually talked.", { dmOnly: true }),
        t("we've never spoken, so I'll keep it short."),
        t("this is a cold message, but at least it's a short one."),
        t("we've never spoken, so feel free to say no to this."),
        // Short, so that a connection request still fits with the rest of the message
        t("we haven't met, so I'll be brief."),
        t('a short one from a stranger.'),
      ],
      known: [
        t("it's been a while."),
        t('long time no talk.'),
        t("I hope you don't mind a quick favour after all this time."),
        // Says nothing about time, for someone you talked to recently
        t('I have a small favour to ask.'),
      ],
    },
    // A connection on LinkedIn may be a stranger, so no line says that they know the person
    context: [
      t("I'd love to talk to {target} about {reason}."),
      t("I'm trying to reach {target}, and I noticed you might know them."),
      t('I want to ask {target} about {reason}, and I thought you might know them.'),
      // Short, for a connection request, so there is no room for the reason
      t("I'm trying to reach {target}."),
      t("I'd love to meet {target}."),
    ],
    // No context line asks for the intro, so every one of these has to
    ask: [
      t('If you think it makes sense, would you be up for a quick intro?'),
      t("If you're comfortable with it, an intro would mean a lot, and I can send a short note you can forward."),
      t('Could you put us in touch, or would you rather not?'),
      t('If you know them well enough, would you mind introducing us?'),
      t('Would you be comfortable introducing us, or is there a better way to go about it?'),
      // Short, for a connection request
      t('Would you be up for introducing us?'),
      t('Could you introduce us?'),
      t('Do you know them well enough to introduce us?'),
    ],
  },
  {
    id: 'thanks',
    label: 'Thanks after a call',
    description: 'For thanking someone after a call or a job interview.',
    fields: [
      {
        id: 'topic',
        label: 'What you talked about (optional)',
        placeholder: 'how your team handles onboarding',
        hint: 'Finishes the sentence “I enjoyed talking about …”. Never saved.',
      },
      signature,
    ],
    // You have just talked
    relationship: 'known',
    // You can already write to them, so there is no request to send
    format: 'dm',
    // The app does not know when you talked, or whether it was a call or an interview, so no line says
    openers: {
      new: [],
      known: [
        t('thanks for taking the time to talk to me.'),
        t('thanks for the good conversation.'),
        t('I wanted to say a proper thank you for your time.'),
        t('thank you for being so open with me.'),
        t('I really appreciate your time.'),
      ],
    },
    // Some of these have to work without {topic}, because it is optional
    context: [
      t('I enjoyed talking about {topic}.'),
      t('What you said about {topic} stuck with me.'),
      t('What you told me about {topic} was really useful.'),
      t('It was good to hear how you see things.'),
      t('I came away with plenty to think about.'),
      t('I learned a lot from talking to you.'),
    ],
    ask: [
      t("If there's anything else you need from me, just ask."),
      t("If any questions come up on your side, I'm happy to answer them."),
      t('What would be a good next step from here?'),
      t("I'd be glad to pick this up again whenever it suits you."),
      t('No need to reply, I just wanted to say thanks.'),
    ],
  },
  {
    id: 'recommend',
    label: 'Asking for a recommendation',
    description: 'For asking someone you have worked with to recommend you on LinkedIn.',
    fields: [
      {
        id: 'project',
        label: 'What you worked on together (optional)',
        placeholder: 'the billing redesign',
        hint: 'Finishes the sentence “I really enjoyed working with you on …”. Never saved.',
      },
      {
        id: 'highlight',
        label: 'What they could mention (optional)',
        placeholder: 'how we handled the launch',
        hint: 'Finishes the sentence “Maybe with a line about …”. Never saved.',
      },
      signature,
    ],
    // Only someone who has worked with you can recommend you
    relationship: 'known',
    // You know each other, so there is no request to send
    format: 'dm',
    // The app does not know how long ago you worked together, or who was whose manager or client, so no line says
    openers: {
      new: [],
      known: [
        t('I have a small favour to ask.'),
        t("quick favour, and it's fine to say no."),
        t("I hope you don't mind me asking for a favour."),
        t("there's something I'd like to ask you."),
        t("I'm after a small favour, and you came to mind."),
      ],
    },
    // Some of these have to work without {project}, because it is optional
    context: [
      t('I really enjoyed working with you on {project}.'),
      t("I'm updating my profile, and our work on {project} belongs on it."),
      t('You saw my work on {project} up close.'),
      t("I'm updating my profile, and a few words from you would mean a lot."),
      t("You know what I'm like to work with."),
      t("I'd rather people heard about my work from you than from me."),
    ],
    // No context line asks for the recommendation, so every one of these has to
    ask: [
      t('Would you write me a short LinkedIn recommendation?'),
      t('Would you write me a short LinkedIn recommendation, maybe with a line about {highlight}?'),
      t('Could you write me a LinkedIn recommendation that mentions {highlight}?'),
      t('If you have a few minutes, would you write me a recommendation on LinkedIn?'),
      t('Could you write me a LinkedIn recommendation, and would it help if I sent a few points to start from?'),
      t('Would you mind writing two or three sentences about working with me, as a LinkedIn recommendation?'),
    ],
  },
]
