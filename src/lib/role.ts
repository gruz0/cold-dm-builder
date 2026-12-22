import type { DetailId, Fields, MessageFields } from '../content'
import { type ArticleOverride, toggleArticle } from './builder'
import type { Profile } from './storage'

// The role someone is hiring for is not the one they are looking for, so each is saved on its own. Everywhere else there
// is one `role`: the current purpose's. Lines, placeholders and the form don't need to know that there are two.

function isHiring(profile: Profile): boolean {
  return profile.purposeId === 'hiring'
}

// The details as the current purpose reads them
export function fieldsFor(profile: Profile, messageFields: MessageFields): Fields {
  const { hiringRole, ...details } = profile.fields
  return { ...details, role: isHiring(profile) ? hiringRole : details.role, ...messageFields }
}

export function articleOverrideFor(profile: Profile): ArticleOverride | null {
  return isHiring(profile) ? profile.hiringArticleOverride : profile.articleOverride
}

export function withDetail(profile: Profile, field: DetailId, value: string): Profile {
  const key = field === 'role' && isHiring(profile) ? 'hiringRole' : field
  return { ...profile, fields: { ...profile.fields, [key]: value } }
}

// After the a/an button in front of the role
export function withOtherArticle(profile: Profile): Profile {
  return isHiring(profile)
    ? { ...profile, hiringArticleOverride: toggleArticle(profile.fields.hiringRole, profile.hiringArticleOverride) }
    : { ...profile, articleOverride: toggleArticle(profile.fields.role, profile.articleOverride) }
}
