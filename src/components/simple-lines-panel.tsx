import { Plus, Trash2 } from 'lucide-react'
import { type FormEvent, type ReactNode, useId, useRef, useState } from 'react'
import { type Pool, type PsLine, REPEAT_NOTES, type Repeat } from '../lib/builder'
import type { LineUse } from '../lib/sent'
import { LineCheckbox } from './line-checkbox'
import { goToField, LineField } from './line-field'
import { useLineUndo } from './line-undo'
import type { DraftProps } from './own-lines-editor'
import { type Hiding, LinePicker } from './part-panel'
import { Button } from './ui/button'
import { Label } from './ui/label'

interface SimpleLinesPanelProps extends DraftProps {
  // "P.S." or "sign-off", as it reads in a sentence
  noun: string
  // Heading for the user's own lines
  heading: string
  placeholder: string
  // Explains the part while it is on and while it is off
  introOn: ReactNode
  introOff: ReactNode
  // Shown only while there are no lines of your own
  examples?: string[]
  on: boolean
  pool: Pool
  lines: PsLine[]
  pickedKey: string | null
  // Of a connection request, or null when the length does not matter
  limit: number | null
  lengthIf: (key: string) => number
  usageOf: (key: string) => LineUse
  onPick: (key: string) => void
  // For a part with built-in lines
  hiding?: Hiding
  // Saves the line, or gives back why it cannot be saved
  onAdd: (text: string) => string | null
  // What a saved line says again, which keeps it out of the message
  repeatOf: (line: PsLine) => Repeat | null
  onEdit: (id: string, text: string) => void
  // For a part whose lines are not all for everyone
  onOnlyWhenChosenChange?: (id: string, onlyWhenChosen: boolean) => void
  onRemove: (id: string) => void
  onRestore: (line: PsLine, beforeId: string | null) => void
}

const ONLY_WHEN_CHOSEN = 'Only when I choose it'

// Opens under "Choose" on the P.S. and sign-off rows: pick a line, and write, edit or delete your own. These parts are
// the same for every purpose, so there is no purpose or relationship to choose here.
export function SimpleLinesPanel({
  noun,
  heading,
  placeholder,
  introOn,
  introOff,
  examples = [],
  on,
  pool,
  lines,
  pickedKey,
  limit,
  lengthIf,
  usageOf,
  onPick,
  hiding,
  draft,
  onDraftChange,
  onAdd,
  repeatOf,
  onEdit,
  onOnlyWhenChosenChange,
  onRemove,
  onRestore,
}: SimpleLinesPanelProps) {
  const id = useId()
  const [error, setError] = useState<string | null>(null)
  const [added, setAdded] = useState(false)
  const draftField = useRef<HTMLTextAreaElement>(null)
  const { fieldProps, remove, bar } = useLineUndo({ lines, onRemove, onRestore })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft.text.trim()) return
    const problem = onAdd(draft.text)
    if (problem) {
      setError(problem)
      draftField.current?.focus()
      return
    }
    onDraftChange({ text: '' })
    setAdded(true)
    // An empty field disables "Add", which would drop the keyboard if it was there
    draftField.current?.focus()
  }

  return (
    <div className="space-y-5">
      {on && (pool.candidates.length > 0 || pool.hidden.length > 0) && (
        <LinePicker
          label={noun}
          pool={pool}
          pickedKey={pickedKey}
          limit={limit}
          lengthIf={lengthIf}
          usageOf={usageOf}
          onPick={onPick}
          hiding={hiding}
          onWrite={() => goToField(draftField.current)}
        />
      )}

      <section className="space-y-2">
        <div>
          <h3 className="text-base font-semibold">{heading}</h3>
          <p className="text-muted-foreground text-sm">{on ? introOn : introOff}</p>
          {onOnlyWhenChosenChange && lines.length > 0 && (
            <p className="text-muted-foreground mt-2 text-sm">
              Not for everyone? Tick “{ONLY_WHEN_CHOSEN}” and the line is never picked at random. It’s used for one
              person, and “Next person” takes it out.
            </p>
          )}
        </div>

        {lines.length > 0 ? (
          <ul className="space-y-2">
            {lines.map((line, index) => {
              const repeat = repeatOf(line)
              const noteId = `${id}-note-${index}`
              return (
                <li key={line.id} className="space-y-1">
                  <div className="flex gap-2">
                    <LineField
                      {...fieldProps(line)}
                      value={line.text}
                      aria-label={`${noun} line ${index + 1}`}
                      aria-describedby={repeat ? noteId : undefined}
                      onChange={(text) => onEdit(line.id, text)}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${noun} line ${index + 1}`}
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
                  {onOnlyWhenChosenChange && (
                    <LineCheckbox
                      checked={line.onlyWhenChosen === true}
                      onChange={(checked) => onOnlyWhenChosenChange(line.id, checked)}
                      label={ONLY_WHEN_CHOSEN}
                      name={`${ONLY_WHEN_CHOSEN}, ${noun} line ${index + 1}`}
                    />
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          examples.length > 0 && (
            <div className="text-muted-foreground space-y-1 text-sm">
              <p>No lines yet. For example:</p>
              <ul className="space-y-1">
                {examples.map((example) => (
                  <li key={example}>{example}</li>
                ))}
              </ul>
            </div>
          )
        )}

        {bar}

        {/* Further from the saved lines than they are from each other, so it does not look like part of the last one */}
        <form onSubmit={submit} className="flex flex-wrap gap-x-2 gap-y-1 pt-2">
          <Label htmlFor={`${id}-new`} className="basis-full">
            New {noun} line
          </Label>
          <LineField
            ref={draftField}
            value={draft.text}
            id={`${id}-new`}
            placeholder={placeholder}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            // With large text it takes a line of its own, instead of a few letters' width beside the button
            className="min-w-[min(100%,14rem)] flex-1"
            onChange={(text) => {
              onDraftChange({ text })
              setError(null)
              setAdded(false)
            }}
          />
          <Button type="submit" variant="outline" disabled={!draft.text.trim()}>
            <Plus />
            Add
          </Button>
        </form>
        {error && (
          <p id={`${id}-error`} role="alert" className="text-destructive text-sm break-words">
            {error}
          </p>
        )}
        <p role="status" className="sr-only">
          {added ? 'Line added.' : ''}
        </p>
      </section>
    </div>
  )
}
