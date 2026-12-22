import { type Format, PURPOSES, type Purpose, type PurposeId, type Relationship } from '../content'
import { type Page, pageFor } from '../pages'
import type { Step } from './steps'
import type { Profile } from './storage'

// A link can open the builder with a few things filled in: /hiring/#name=Sarah&talked=no&format=request
// The purpose can also come after the "#", as #purpose=hiring, on the home page's address.
// They come after the "#", which browsers never send to a server, because a name must not leave the browser.
export interface LinkValues {
  name?: string
  purposeId?: PurposeId
  relationship?: Relationship
  format?: Format
}

const NAME_LIMIT = 60

const TALKED: Record<string, Relationship> = { no: 'new', yes: 'known' }
const FORMATS: Record<string, Format> = { dm: 'dm', request: 'request' }

function lookUp<T>(choices: Record<string, T>, value: string): T | undefined {
  return Object.hasOwn(choices, value) ? choices[value] : undefined
}

// Anything missing or unrecognised is left out, so a mistyped link still opens the builder
export function parseLink(hash: string): LinkValues {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const choice = (key: string) => (params.get(key) ?? '').trim().toLowerCase()

  // One line and a sensible length, whatever the spreadsheet cell had in it
  const name = Array.from((params.get('name') ?? '').replace(/[\s\p{Cc}]+/gu, ' ').trim())
    .slice(0, NAME_LIMIT)
    .join('')
    .trim()
  const purposeId = PURPOSES.find((purpose) => purpose.id === choice('purpose'))?.id
  const relationship = lookUp(TALKED, choice('talked'))
  const format = lookUp(FORMATS, choice('format'))

  return {
    ...(name ? { name } : {}),
    ...(purposeId ? { purposeId } : {}),
    ...(relationship ? { relationship } : {}),
    ...(format ? { format } : {}),
  }
}

// Reads the link and clears it from the address bar. It has to run before analytics loads, which reports the
// address. Everything after the "#" goes, because a mistyped key can hold a name too.
export function takeLink(): LinkValues {
  const { hash, pathname, search } = window.location
  if (!hash) return {}
  window.history.replaceState(window.history.state, '', pathname + search)
  return parseLink(hash)
}

// A purpose's own page chooses the purpose, and the one for connection requests chooses that, unless the link says otherwise
export function linkOnPage(link: LinkValues, page: Page | null): LinkValues {
  if (!page) return link
  return page.purposeId ? { purposeId: page.purposeId, ...link } : { format: 'request', ...link }
}

// The choices a link makes, as if they had been clicked, and the first-visit questions it already answers.
// A choice the purpose has no use for is ignored, so the saved one is left alone for the other purposes.
export function applyLink(profile: Profile, link: LinkValues): { profile: Profile; answered: Step[] } {
  const purposeId = link.purposeId ?? profile.purposeId
  const purpose = PURPOSES.find((candidate) => candidate.id === purposeId)
  return {
    profile: {
      ...profile,
      purposeId,
      relationship: (!purpose?.relationship && link.relationship) || profile.relationship,
      format: (!purpose?.format && link.format) || profile.format,
    },
    answered: [
      ...(link.purposeId ? (['purpose'] as const) : []),
      ...(link.name ? (['recipient'] as const) : []),
      ...(link.relationship ? (['relationship'] as const) : []),
    ],
  }
}

// A link to share, to the purpose's own page. `base` is the home page's address. It never has a name or any of the details in it.
export function linkTo(base: string, purpose: Purpose, relationship: Relationship, format: Format): string {
  const params = new URLSearchParams()
  if (!purpose.relationship) params.set('talked', relationship === 'known' ? 'yes' : 'no')
  if (!purpose.format) params.set('format', format)
  const url = `${base}${pageFor(purpose.id).slug}/`
  return params.size > 0 ? `${url}#${params}` : url
}
