import type { OwnLine, PsLine } from './builder'
import type { SentMessage } from './sent'
import { DEFAULT_PROFILE, type Profile } from './storage'

// Everything the app saves in the browser, split the way a person thinks about it
export type ResetItem =
  | 'ownLines'
  | 'signoffLines'
  | 'psLines'
  | 'hiddenLines'
  | 'sentMessages'
  | 'name'
  | 'details'
  | 'choices'

export type ResetChoice = Record<ResetItem, boolean>

export const NO_RESET: ResetChoice = {
  ownLines: false,
  signoffLines: false,
  psLines: false,
  hiddenLines: false,
  sentMessages: false,
  name: false,
  details: false,
  choices: false,
}

export const RESET_ITEMS: ResetItem[] = [
  'ownLines',
  'signoffLines',
  'psLines',
  'hiddenLines',
  'sentMessages',
  'name',
  'details',
  'choices',
]

export interface Saved {
  profile: Profile
  psLines: PsLine[]
  signoffLines: PsLine[]
  ownLines: OwnLine[]
  hiddenLines: string[]
  sentMessages: SentMessage[]
}

// What there is to delete for each item, to disable the ones that are already empty
export function resetCounts(saved: Saved): Record<ResetItem, number> {
  const { fields, articleOverride, hiringArticleOverride } = saved.profile
  return {
    ownLines: saved.ownLines.length,
    signoffLines: saved.signoffLines.length,
    psLines: saved.psLines.length,
    hiddenLines: saved.hiddenLines.length,
    sentMessages: saved.sentMessages.length,
    name: fields.signature.trim() ? 1 : 0,
    details:
      [fields.role, fields.hiringRole, fields.companyType, fields.company, fields.service].filter((value) =>
        value.trim(),
      ).length +
      (articleOverride ? 1 : 0) +
      (hiringArticleOverride ? 1 : 0),
    // Choices always exist: they are what the page is set to
    choices: 1,
  }
}

// What is left after deleting the chosen items. Choosing "choices" puts the page back to how a first visit
// finds it, so the first questions are asked again.
export function applyReset(saved: Saved, choice: ResetChoice): Saved {
  let profile: Profile = { ...saved.profile, fields: { ...saved.profile.fields } }

  if (choice.name) profile.fields.signature = ''
  if (choice.details) {
    profile.fields.role = ''
    profile.fields.hiringRole = ''
    profile.fields.companyType = ''
    profile.fields.company = ''
    profile.fields.service = ''
    profile.articleOverride = null
    profile.hiringArticleOverride = null
  }
  if (choice.choices) {
    profile = {
      ...profile,
      purposeId: DEFAULT_PROFILE.purposeId,
      relationship: DEFAULT_PROFILE.relationship,
      requestFrom: DEFAULT_PROFILE.requestFrom,
      format: DEFAULT_PROFILE.format,
      premium: DEFAULT_PROFILE.premium,
      openerOn: DEFAULT_PROFILE.openerOn,
      signoffOn: DEFAULT_PROFILE.signoffOn,
      psOn: DEFAULT_PROFILE.psOn,
      lineBreaks: DEFAULT_PROFILE.lineBreaks,
      setupDone: DEFAULT_PROFILE.setupDone,
    }
  }

  return {
    profile,
    ownLines: choice.ownLines ? [] : saved.ownLines,
    signoffLines: choice.signoffLines ? [] : saved.signoffLines,
    psLines: choice.psLines ? [] : saved.psLines,
    hiddenLines: choice.hiddenLines ? [] : saved.hiddenLines,
    sentMessages: choice.sentMessages ? [] : saved.sentMessages,
  }
}

const LABELS: Record<ResetItem, (count: number) => string> = {
  ownLines: (count) => `your openers, context lines and asks (${count})`,
  signoffLines: (count) => `your sign-off lines (${count})`,
  psLines: (count) => `your P.S. lines (${count})`,
  hiddenLines: () => 'your list of hidden lines',
  sentMessages: () => 'your list of copied messages',
  name: () => 'your name',
  details: () => 'your roles, company, kind of company and what you do',
  choices: () =>
    'your choices (purpose, whether you’ve talked before, who sent the request, message type, LinkedIn Premium, which parts are on, line breaks and locks)',
}

// "your name and your roles, company, kind of company and what you do", for the question before deleting
export function describeReset(choice: ResetChoice, counts: Record<ResetItem, number>): string {
  const parts = RESET_ITEMS.filter((item) => choice[item]).map((item) => LABELS[item](counts[item]))
  if (parts.length < 2) return parts.join('')
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}
