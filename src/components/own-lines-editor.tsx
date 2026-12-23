import { Plus, Trash2 } from 'lucide-react'
import { type FormEvent, type RefObject, useId, useState } from 'react'
import { type Purpose, REQUEST_FROM_SCOPES, type Relationship, type RequestFrom, type RequestSender } from '../content'
import {
  type OwnLine,
  type OwnLinePart,
  ownLineProblem,
  placeholdersFor,
  REPEAT_NOTES,
  type Repeat,
} from '../lib/builder'
import { cn } from '../lib/utils'
import { LineCheckbox } from './line-checkbox'
import { LineField } from './line-field'
import { useLineUndo } from './line-undo'
import { SuggestNote } from './suggest-line'
import { Button } from './ui/button'
import { Label } from './ui/label'

type Scope = OwnLine['relationship']

const SELECT =
  'border-input bg-card focus-visible:border-ring focus-visible:ring-ring h-9 max-w-full border px-2 text-base focus-visible:outline-hidden focus-visible:ring-[3px] md:text-sm'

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

// A new line while it is being written. The builder keeps it, so closing the panel does not lose it.
export interface LineDraft {
  text: string
  // Who it is for, once that has been chosen
  scope?: Scope
  dmOnly?: boolean
  // Who has to have sent the connection request, once that has been chosen
  requestFrom?: RequestFrom
}

export interface DraftProps {
  draft: LineDraft
  onDraftChange: (draft: LineDraft) => void
}

export interface OwnLinesHandlers {
  // Saves the line, or gives back why it cannot be saved
  onAdd: (
    part: OwnLinePart,
    relationship: Scope,
    text: string,
    only: { dmOnly: boolean; requestFrom?: RequestSender },
  ) => string | null
  // What a saved line says again, which keeps it out of the message
  repeatOf: (line: OwnLine) => Repeat | null
  onEdit: (id: string, text: string) => void
  onToggleDmOnly: (id: string, dmOnly: boolean) => void
  // Undefined when the line fits whoever sent the request
  onRequestFromChange: (id: string, requestFrom: RequestSender | undefined) => void
  onRemove: (id: string) => void
  onRestore: (line: OwnLine, beforeId: string | null) => void
}

// "Works whoever sent the request" is how a line without a side is shown, and nothing is saved for it
function senderOf(requestFrom: RequestFrom): RequestSender | undefined {
  return requestFrom === 'unsure' ? undefined : requestFrom
}

function RequestFromSelect({
  label,
  value,
  onChange,
}: {
  label: string
  value: RequestFrom
  onChange: (requestFrom: RequestFrom) => void
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value as RequestFrom)}
      className={cn(SELECT, 'w-full sm:w-auto')}
    >
      {REQUEST_FROM_SCOPES.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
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
    // "For", as under a saved line
    <div className="flex min-w-0 basis-full items-center gap-2 self-start sm:basis-auto">
      <label htmlFor={id} className="text-muted-foreground text-sm">
        For
      </label>
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value as Scope)}
        className={cn(SELECT, 'min-w-0 flex-1')}
      >
        {scopes.map((scope) => (
          <option key={scope} value={scope}>
            {SCOPE_LABELS[scope]}
          </option>
        ))}
      </select>
    </div>
  )
}

export function OwnLinesEditor({
  draftField,
  part,
  purpose,
  relationship,
  requestFrom,
  lines,
  draft,
  onDraftChange,
  onAdd,
  repeatOf,
  onEdit,
  onToggleDmOnly,
  onRequestFromChange,
  onRemove,
  onRestore,
}: DraftProps & {
  // The field for a new line
  draftField: RefObject<HTMLTextAreaElement | null>
  part: OwnLinePart
  purpose: Purpose
  relationship: Relationship
  // Who sent the connection request, for this message
  requestFrom: RequestFrom
  lines: OwnLine[]
  onAdd: OwnLinesHandlers['onAdd']
  repeatOf: OwnLinesHandlers['repeatOf']
  onEdit: OwnLinesHandlers['onEdit']
  onToggleDmOnly: OwnLinesHandlers['onToggleDmOnly']
  onRequestFromChange: OwnLinesHandlers['onRequestFromChange']
  onRemove: OwnLinesHandlers['onRemove']
  onRestore: OwnLinesHandlers['onRestore']
}) {
  const config = PART_CONFIG[part]
  const id = useId()
  const { text: draftText, scope, dmOnly = false } = draft
  const [added, setAdded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { fieldProps, remove, bar } = useLineUndo({ lines, onRemove, onRestore })
  // Only an opener can say that it assumes you are connected, and only where a connection request is possible
  const canBeDmOnly = config.part === 'opener' && purpose.format !== 'dm'

  // A purpose for one relationship has nothing to choose
  const fixed = purpose.relationship
  const defaultScope: Scope = fixed ?? (config.part === 'opener' ? relationship : 'both')
  // A purpose for one relationship decides for itself, whatever was picked under another purpose
  const chosen = fixed ?? (scope && config.scopes.includes(scope) ? scope : defaultScope)
  // Like the relationship, an opener starts out for this answer: "thanks for accepting" thanks the wrong person otherwise
  const chosenFrom = draft.requestFrom ?? (config.part === 'opener' ? requestFrom : 'unsure')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!draftText.trim()) return
    const problem = onAdd(config.part, chosen, draftText, {
      dmOnly: canBeDmOnly && dmOnly,
      requestFrom: purpose.asksRequestFrom ? senderOf(chosenFrom) : undefined,
    })
    if (problem) {
      setError(problem)
      draftField.current?.focus()
      return
    }
    onDraftChange({ text: '', scope, requestFrom: draft.requestFrom })
    setError(null)
    setAdded(true)
    // An empty field disables "Add", which would drop the keyboard if it was there
    draftField.current?.focus()
  }

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-2">
      <div>
        <h3 id={`${id}-title`} className="text-base font-semibold">
          {config.title}
        </h3>
        <p className="text-muted-foreground text-sm">{config.hint}</p>
      </div>

      {lines.length > 0 && (
        <ul className="space-y-2">
          {lines.map((line, index) => {
            const problem = ownLineProblem(line.text, purpose)
            const repeat = problem ? null : repeatOf(line)
            const noteId = `${id}-note-${index}`
            return (
              <li key={line.id} className="space-y-1">
                <div className="flex gap-2">
                  <LineField
                    {...fieldProps(line)}
                    value={line.text}
                    aria-label={`Your own ${config.singular}, line ${index + 1}`}
                    aria-invalid={problem ? true : undefined}
                    aria-describedby={problem || repeat ? noteId : undefined}
                    onChange={(text) => onEdit(line.id, text)}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete your own ${config.singular} line ${index + 1}`}
                    onClick={() => remove(line)}
                  >
                    <Trash2 />
                  </Button>
                </div>
                {repeat && (
                  <p id={noteId} className="text-sm">
                    {REPEAT_NOTES[repeat]}
                  </p>
                )}
                {problem ? (
                  <p id={noteId} className="text-destructive text-sm break-words">
                    {problem} This line is not used until you fix it.
                  </p>
                ) : (
                  (!fixed || canBeDmOnly || purpose.asksRequestFrom) && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      {!fixed && (
                        <p className="text-muted-foreground text-sm">For: {SCOPE_LABELS[line.relationship]}</p>
                      )}
                      {purpose.asksRequestFrom && (
                        <RequestFromSelect
                          label={`When to use your own ${config.singular}, line ${index + 1}`}
                          value={line.requestFrom ?? 'unsure'}
                          onChange={(next) => onRequestFromChange(line.id, senderOf(next))}
                        />
                      )}
                      {canBeDmOnly && (
                        <LineCheckbox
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

      {bar}

      {/* Further from the saved lines than they are from each other, so it does not look like part of the last one */}
      <form onSubmit={submit} className="space-y-1 pt-2">
        <Label htmlFor={`${id}-new`}>New {config.singular} line</Label>
        <div className="flex flex-wrap gap-2">
          {!fixed && config.scopes.length > 1 && (
            <ScopeSelect
              id={`${id}-scope`}
              label={`Who your new ${config.singular} is for`}
              scopes={config.scopes}
              value={chosen}
              onChange={(next) => {
                onDraftChange({ ...draft, scope: next })
                // The line may be new for these people
                setError(null)
              }}
            />
          )}
          <LineField
            ref={draftField}
            value={draftText}
            id={`${id}-new`}
            placeholder={config.placeholder}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error ${id}-details` : `${id}-details`}
            // With large text it takes a line of its own, instead of a few letters' width beside the others
            className="min-w-[min(100%,14rem)] flex-1"
            onChange={(text) => {
              onDraftChange({ ...draft, text })
              setError(null)
              setAdded(false)
            }}
          />
          <Button type="submit" variant="outline" disabled={!draftText.trim()}>
            <Plus />
            Add
          </Button>
        </div>
        {purpose.asksRequestFrom && (
          <RequestFromSelect
            label={`When to use your new ${config.singular}`}
            value={chosenFrom}
            onChange={(next) => {
              onDraftChange({ ...draft, requestFrom: next })
              // The line may be new for this answer
              setError(null)
            }}
          />
        )}
        {error && (
          <p id={`${id}-error`} role="alert" className="text-destructive text-sm break-words">
            {error}
          </p>
        )}
        <p id={`${id}-details`} className="text-muted-foreground text-sm">
          {placeholderHint(purpose)}
        </p>
        {canBeDmOnly && (
          <LineCheckbox
            checked={dmOnly}
            onChange={(checked) => {
              onDraftChange({ ...draft, dmOnly: checked })
              setError(null)
            }}
            label="Direct messages only (it assumes you’re already connected)"
          />
        )}
        <p role="status" className="sr-only">
          {added ? 'Line added.' : ''}
        </p>
      </form>

      {/* Only once there is a line to suggest */}
      {lines.length > 0 && <SuggestNote>Could others use one of yours?</SuggestNote>}
    </section>
  )
}

const ANY_OF = new Intl.ListFormat('en-GB', { type: 'disjunction' })

// The placeholders a purpose can use in its own lines
function placeholderHint(purpose: Purpose): string {
  const names = placeholdersFor(purpose)
  if (names.length === 0) return 'This purpose has no details to fill in, so write plain sentences.'
  const article = names.includes('{a:role}') ? ' {a:role} adds “a” or “an”.' : ''
  return `Type ${ANY_OF.format(names)} where your details should go.${article}`
}
