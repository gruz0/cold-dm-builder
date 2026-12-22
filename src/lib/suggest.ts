import { PURPOSES, RELATIONSHIPS } from '../content'
import { PART_LABELS } from './builder'
import { REPOSITORY_URL } from './site'

export const SUGGEST_EMAIL = 'hi@alexkadyrov.com'

// The form in .github/ISSUE_TEMPLATE. Both ways are the same for everyone: nothing a person typed or chose is added,
// because it would leave the browser with the address.
export const SUGGEST_FORM_URL = `${REPOSITORY_URL}/issues/new?template=suggest-a-line.yml`

// The questions of the form, for the person to answer in the email
const EMAIL_BODY = `The line:


Which part is it? (${[PART_LABELS.opener, PART_LABELS.context, PART_LABELS.ask].join(', ')})


What is the message for? (${PURPOSES.map(({ label }) => label).join(', ')})


Who is it for? (${[...RELATIONSHIPS.map(({ label }) => label), 'Either'].join(', ')})


Have you sent it to anyone, and did you get a reply? (optional)


By sending this, I confirm that:
- I wrote this line myself, without AI.
- It has no real names, companies or private details in it.
- It can be edited and published in Cold DM Builder under the MIT License.
`

// Mail apps want a carriage return in a line break
export const SUGGEST_MAILTO = `mailto:${SUGGEST_EMAIL}?subject=${encodeURIComponent('Line suggestion for Cold DM Builder')}&body=${encodeURIComponent(EMAIL_BODY.replaceAll('\n', '\r\n'))}`
