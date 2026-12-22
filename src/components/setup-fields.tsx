import type { FieldId, Fields, Purpose } from '../content'
import { type Article, fillLine, resolveArticle } from '../lib/builder'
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
        placeholder="e.g. Sarah"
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
  // What is wrong with a field, by field
  errors?: Partial<Record<FieldId, string>>
  className?: string
}

// Details a purpose needs. Most are saved; the ones that can name someone else are not.
export function DetailsFields({
  profile,
  fields,
  specs,
  onFieldChange,
  onToggleArticle,
  errors = {},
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
        // Null while the field is empty
        const reading = field.reads ? fillLine(field.reads, fields, article) : null
        const hint = [reading && `Reads as “${reading}”.`, field.hint].filter(Boolean).join(' ')
        const error = errors[field.id]
        const describedBy = [error && `${id}-error`, hint && hintId].filter(Boolean).join(' ')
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
                placeholder={`e.g. ${field.placeholder}`}
                autoComplete={AUTOCOMPLETE[field.id] ?? 'off'}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy || undefined}
                onChange={(event) => onFieldChange(field.id, event.target.value)}
              />
            </div>
            {error && (
              <p id={`${id}-error`} role="alert" className="text-destructive text-sm">
                {error}
              </p>
            )}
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
