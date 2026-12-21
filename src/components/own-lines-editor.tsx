import { Plus, Trash2 } from 'lucide-react'
import { type FormEvent, useId, useState } from 'react'
import { PLACEHOLDER_FIELDS, type Purpose, type Relationship } from '../content'
import { type OwnLine, type OwnLinePart, ownLineProblem } from '../lib/builder'
import { Button } from './ui/button'
import { Input } from './ui/input'

type Scope = OwnLine['relationship']

const SCOPE_LABELS: Record<Scope, string> = { new: 'Never talked', known: 'Talked before', both: 'Either' }

interface PartConfig {
  part: OwnLinePart
  title: string
  // For labels: "New opener line"
  singular: string
  hint: string
  placeholder: string
  // An opener is for one relationship; a context or an ask can be for both
  scopes: Scope[]
}

const PART_CONFIG: Record<OwnLinePart, PartConfig> = {
  opener: {
    part: 'opener',
    title: 'Your own openers',
    singular: 'opener',
    hint: 'Follows “Hi Sarah,” so start in lowercase.',
    placeholder: 'we met at the conference last spring.',
    scopes: ['new', 'known'],
  },
  context: {
    part: 'context',
    title: 'Your own context lines',
    singular: 'context',
    hint: 'One line about you or why you’re writing.',
    placeholder: 'I’ve been following your company for a while.',
    scopes: ['both', 'new', 'known'],
  },
  ask: {
    part: 'ask',
    title: 'Your own asks',
    singular: 'ask',
    hint: 'One plain ask.',
    placeholder: 'If you hear of anything, I’d be grateful if you thought of me.',
    scopes: ['both', 'new', 'known'],
  },
}

export interface OwnLinesHandlers {
  onAdd: (part: OwnLinePart, relationship: Scope, text: string, dmOnly: boolean) => void
  onEdit: (id: string, text: string) => void
  onToggleDmOnly: (id: string, dmOnly: boolean) => void
  onRemove: (id: string) => void
}

function DmOnlyCheckbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}) {
  return (
    <label className="text-muted-foreground flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="accent-primary size-4"
      />
      {label}
    </label>
  )
}

function ScopeSelect({
  id,
  label,
  scopes,
  value,
  onChange,
}: {
  id: string
  label: string
  scopes: Scope[]
  value: Scope
  onChange: (scope: Scope) => void
}) {
  return (
    <select
      id={id}
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value as Scope)}
      className="border-input bg-background basis-full sm:basis-auto focus-visible:border-ring focus-visible:ring-ring h-9 rounded-md border px-2 text-base shadow-xs outline-none focus-visible:ring-[3px] md:text-sm dark:bg-input/30"
    >
      {scopes.map((scope) => (
        <option key={scope} value={scope}>
          {SCOPE_LABELS[scope]}
        </option>
      ))}
    </select>
  )
}

export function OwnLinesEditor({
  part,
  purpose,
  relationship,
  lines,
  onAdd,
  onEdit,
  onToggleDmOnly,
  onRemove,
}: {
  part: OwnLinePart
  purpose: Purpose
  relationship: Relationship
  lines: OwnLine[]
  onAdd: OwnLinesHandlers['onAdd']
  onEdit: OwnLinesHandlers['onEdit']
  onToggleDmOnly: OwnLinesHandlers['onToggleDmOnly']
  onRemove: OwnLinesHandlers['onRemove']
}) {
  const config = PART_CONFIG[part]
  const id = useId()
  const [draft, setDraft] = useState('')
  const [scope, setScope] = useState<Scope | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dmOnly, setDmOnly] = useState(false)
  // Only an opener can say that it assumes you are connected
  const canBeDmOnly = config.part === 'opener'

  // A purpose for one relationship has nothing to choose
  const fixed = purpose.relationship
  const defaultScope: Scope = fixed ?? (config.part === 'opener' ? relationship : 'both')
  // A purpose for one relationship decides for itself, whatever was picked under another purpose
  const chosen = fixed ?? (scope && config.scopes.includes(scope) ? scope : defaultScope)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft.trim()) return
    const problem = ownLineProblem(draft, purpose)
    if (problem) {
      setError(problem)
      return
    }
    onAdd(config.part, chosen, draft, canBeDmOnly && dmOnly)
    setDraft('')
    setError(null)
    setDmOnly(false)
  }

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-2">
      <div>
        <h3 id={`${id}-title`} className="text-sm font-medium">
          {config.title}
        </h3>
        <p className="text-muted-foreground text-sm">{config.hint}</p>
      </div>

      {lines.length > 0 && (
        <ul className="space-y-2">
          {lines.map((line, index) => {
            const problem = ownLineProblem(line.text, purpose)
            return (
              <li key={line.id} className="space-y-1">
                <div className="flex gap-2">
                  <Input
                    value={line.text}
                    aria-label={`Your own ${config.singular}, line ${index + 1}`}
                    aria-invalid={problem ? true : undefined}
                    autoComplete="off"
                    onChange={(event) => onEdit(line.id, event.target.value)}
                    onBlur={() => {
                      if (!line.text.trim()) onRemove(line.id)
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete your own ${config.singular} line ${index + 1}`}
                    onClick={() => onRemove(line.id)}
                  >
                    <Trash2 />
                  </Button>
                </div>
                {problem ? (
                  <p className="text-destructive text-sm">{problem} It is not used until you fix it.</p>
                ) : (
                  (!fixed || canBeDmOnly) && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      {!fixed && (
                        <p className="text-muted-foreground text-sm">For: {SCOPE_LABELS[line.relationship]}</p>
                      )}
                      {canBeDmOnly && (
                        <DmOnlyCheckbox
                          checked={line.dmOnly === true}
                          onChange={(checked) => onToggleDmOnly(line.id, checked)}
                          label="Direct messages only"
                        />
                      )}
                    </div>
                  )
                )}
              </li>
            )
          })}
        </ul>
      )}

      <form onSubmit={submit} className="space-y-1">
        <div className="flex flex-wrap gap-2">
          {!fixed && config.scopes.length > 1 && (
            <ScopeSelect
              id={`${id}-scope`}
              label={`Who your new ${config.singular} is for`}
              scopes={config.scopes}
              value={chosen}
              onChange={setScope}
            />
          )}
          <Input
            value={draft}
            aria-label={`New ${config.singular} line`}
            placeholder={config.placeholder}
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            className="min-w-0 flex-1"
            onChange={(event) => {
              setDraft(event.target.value)
              setError(null)
            }}
          />
          <Button type="submit" variant="outline" disabled={!draft.trim()}>
            <Plus />
            Add
          </Button>
        </div>
        {canBeDmOnly && (
          <DmOnlyCheckbox
            checked={dmOnly}
            onChange={setDmOnly}
            label="Direct messages only (it assumes you’re already connected)"
          />
        )}
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
      </form>
    </section>
  )
}

// The placeholders a purpose can use in its own lines
export function placeholderHint(purpose: Purpose): string {
  const names = Object.entries(PLACEHOLDER_FIELDS)
    .filter(([, field]) => purpose.fields.some((spec) => spec.id === field))
    .map(([name]) => `{${name}}`)
  return names.length > 0
    ? `Fill in your details with ${names.join(', ')}.`
    : 'This purpose has no details to fill in, so write plain sentences.'
}
