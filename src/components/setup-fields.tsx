import type { ReactNode } from 'react'
import type { FieldId, Fields, Purpose } from '../content'
import { type Article, resolveArticle } from '../lib/builder'
import type { Profile } from '../lib/storage'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'

// Only what is about the person filling this in: the browser can offer it. A role they are looking for is not.
const AUTOCOMPLETE: Partial<Record<FieldId, string>> = { signature: 'given-name', company: 'organization' }

function domId(field: FieldId) {
  return field.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
}

// Takes the keyboard to a field of the setup card, scrolling it into view
export function focusField(field: FieldId) {
  document.getElementById(domId(field))?.focus()
}

// Typed for each message and never saved
export function RecipientField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor="recipient">Recipient’s first name (optional)</Label>
      <Input
        id="recipient"
        value={value}
        placeholder="Sarah"
        autoComplete="off"
        aria-describedby="recipient-hint"
        onChange={(event) => onChange(event.target.value)}
      />
      <p id="recipient-hint" className="text-muted-foreground text-sm">
        Without a name the message starts with “Hi,”. For this message only. Never saved.
      </p>
    </div>
  )
}

// Your own name, asked first. It is the same value as the sign-off name in the details.
export function NameField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor="signature">Your name (optional)</Label>
      <Input
        id="signature"
        value={value}
        placeholder="Alex"
        autoComplete="given-name"
        aria-describedby="signature-hint"
        onChange={(event) => onChange(event.target.value)}
      />
      <p id="signature-hint" className="text-muted-foreground text-sm">
        It goes under your sign-off, like “Best, Alex”, and in the questions here. Saved in this browser only.
      </p>
    </div>
  )
}

interface DetailsFieldsProps {
  profile: Profile
  fields: Fields
  purpose: Purpose
  // Fields asked somewhere else, such as the name on the first screen
  skip?: FieldId[]
  onFieldChange: (field: FieldId, value: string) => void
  onToggleArticle: () => void
}

// The details this purpose needs. Most are saved; the ones that can name someone else are not.
export function DetailsFields({
  profile,
  fields,
  purpose,
  skip = [],
  onFieldChange,
  onToggleArticle,
}: DetailsFieldsProps) {
  const role = profile.fields.role.trim()
  const article: Article = resolveArticle(profile.fields.role, profile.articleOverride)
  const otherArticle: Article = article === 'a' ? 'an' : 'a'

  return (
    <div className="space-y-4">
      {purpose.fields
        .filter((field) => !skip.includes(field.id))
        .map((field) => {
          const id = domId(field.id)
          const hintId = `${id}-hint`
          const isRole = field.id === 'role'
          const hint: ReactNode = isRole ? (
            role ? (
              <>
                Reads as “{article} {role}”. Wrong article? Use the button.
              </>
            ) : undefined
          ) : (
            field.hint
          )
          return (
            <div key={field.id} className="space-y-2">
              <Label htmlFor={id}>{field.label}</Label>
              {/* The article reads before the role, so it sits first; it stays after the field for the keyboard */}
              <div className="flex gap-2">
                <Input
                  id={id}
                  value={fields[field.id]}
                  placeholder={field.placeholder}
                  autoComplete={AUTOCOMPLETE[field.id] ?? 'off'}
                  aria-describedby={hint ? hintId : undefined}
                  onChange={(event) => onFieldChange(field.id, event.target.value)}
                />
                {isRole && (
                  <Button
                    type="button"
                    variant="outline"
                    className="order-first w-14 shrink-0"
                    disabled={!role}
                    aria-label={`Article before the role: “${article}”. Switch to “${otherArticle}”`}
                    title={`Reads “${article} ${role || 'role'}”. Click to use “${otherArticle}”.`}
                    onClick={onToggleArticle}
                  >
                    {article}
                  </Button>
                )}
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
