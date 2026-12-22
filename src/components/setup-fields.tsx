import type { ReactNode } from 'react'
import type { FieldId, Fields, Purpose } from '../content'
import { type Article, resolveArticle } from '../lib/builder'
import { articleOverrideFor } from '../lib/role'
import type { Profile } from '../lib/storage'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'

// Only what is about the person filling this in: the browser can offer it. A role they are looking for is not.
const AUTOCOMPLETE: Partial<Record<FieldId, string>> = { signature: 'given-name', company: 'organization' }

function domId(field: FieldId) {
  return field.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
}

// Takes the keyboard to a field of the setup card, scrolling it into view. The saved details can be folded away, and
// what is in there takes no focus until they are open.
export function focusField(field: FieldId) {
  const input = document.getElementById(domId(field))
  const folded = input?.closest('details')
  if (folded) folded.open = true
  input?.focus()
}

const RECIPIENT_ID = 'recipient'

// The same, for the recipient's name. Call it straight from the click: iOS only opens the keyboard then.
export function focusRecipient() {
  document.getElementById(RECIPIENT_ID)?.focus()
}

// Typed for each message and never saved
export function RecipientField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={RECIPIENT_ID}>Recipient’s first name (optional)</Label>
      <Input
        id={RECIPIENT_ID}
        name="recipient"
        value={value}
        placeholder="Sarah"
        autoComplete="off"
        aria-describedby="recipient-hint"
        onChange={(event) => onChange(event.target.value)}
      />
      <p id="recipient-hint" className="text-muted-foreground text-sm">
        Never saved.
      </p>
    </div>
  )
}

interface DetailsFieldsProps {
  profile: Profile
  fields: Fields
  // Which ones to ask for
  specs: Purpose['fields']
  onFieldChange: (field: FieldId, value: string) => void
  onToggleArticle: () => void
  className?: string
}

// Details a purpose needs. Most are saved; the ones that can name someone else are not.
export function DetailsFields({
  profile,
  fields,
  specs,
  onFieldChange,
  onToggleArticle,
  className = 'space-y-4',
}: DetailsFieldsProps) {
  const role = fields.role.trim()
  const article: Article = resolveArticle(role, articleOverrideFor(profile))
  const otherArticle: Article = article === 'a' ? 'an' : 'a'

  return (
    <div className={className}>
      {specs.map((field) => {
        const id = domId(field.id)
        const hintId = `${id}-hint`
        const isRole = field.id === 'role'
        const hint: ReactNode = isRole ? (
          role ? (
            <>
              Reads as “{article} {role}”.
            </>
          ) : undefined
        ) : (
          field.hint
        )
        return (
          <div key={field.id} className="space-y-2">
            <Label htmlFor={id}>{field.label}</Label>
            {/* The article reads before the role, so it comes first */}
            <div className="flex gap-2">
              {isRole && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-14 shrink-0"
                  disabled={!role}
                  aria-label={`Article before the role: “${article}”. Switch to “${otherArticle}”`}
                  title={`Reads “${article} ${role || 'role'}”. Select to use “${otherArticle}”.`}
                  onClick={onToggleArticle}
                >
                  {article}
                </Button>
              )}
              <Input
                id={id}
                name={id}
                value={fields[field.id]}
                placeholder={field.placeholder}
                autoComplete={AUTOCOMPLETE[field.id] ?? 'off'}
                aria-describedby={hint ? hintId : undefined}
                onChange={(event) => onFieldChange(field.id, event.target.value)}
              />
            </div>
            {hint && (
              <p id={hintId} className="text-muted-foreground text-sm break-words">
                {hint}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}
