import { Plus, Trash2 } from 'lucide-react'
import { type FormEvent, type ReactNode, useRef, useState } from 'react'
import type { Pool, PsLine } from '../lib/builder'
import { goToField, LineField } from './line-field'
import { useLineUndo } from './line-undo'
import { type Hiding, LinePicker } from './part-panel'
import { Button } from './ui/button'

interface SimpleLinesPanelProps {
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
  isRequest: boolean
  lengthIf: (key: string) => number
  onPick: (key: string) => void
  // For a part with built-in lines
  hiding?: Hiding
  onAdd: (text: string) => void
  onEdit: (id: string, text: string) => void
  onRemove: (id: string) => void
  onRestore: (line: PsLine, beforeId: string | null) => void
}

// Opens under the P.S. and sign-off rows' gear: pick a line, and write, edit or delete your own. These parts are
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
  isRequest,
  lengthIf,
  onPick,
  hiding,
  onAdd,
  onEdit,
  onRemove,
  onRestore,
}: SimpleLinesPanelProps) {
  const [draft, setDraft] = useState('')
  const [added, setAdded] = useState(false)
  const draftField = useRef<HTMLTextAreaElement>(null)
  const { fieldProps, remove, bar } = useLineUndo({ lines, onRemove, onRestore })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft.trim()) return
    onAdd(draft)
    setDraft('')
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
          isRequest={isRequest}
          lengthIf={lengthIf}
          onPick={onPick}
          hiding={hiding}
          onWrite={() => goToField(draftField.current)}
        />
      )}

      <section className="space-y-2">
        <div>
          <h3 className="text-base font-semibold">{heading}</h3>
          <p className="text-muted-foreground text-sm">{on ? introOn : introOff}</p>
        </div>

        {lines.length > 0 ? (
          <ul className="space-y-2">
            {lines.map((line, index) => (
              <li key={line.id} className="flex gap-2">
                <LineField
                  {...fieldProps(line)}
                  value={line.text}
                  aria-label={`${noun} line ${index + 1}`}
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
              </li>
            ))}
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

        <form onSubmit={submit} className="flex gap-2">
          <LineField
            ref={draftField}
            value={draft}
            aria-label={`New ${noun} line`}
            placeholder={placeholder}
            onChange={(text) => {
              setDraft(text)
              setAdded(false)
            }}
          />
          <Button type="submit" variant="outline" disabled={!draft.trim()}>
            <Plus />
            Add
          </Button>
        </form>
        <p role="status" className="sr-only">
          {added ? 'Line added.' : ''}
        </p>
      </section>
    </div>
  )
}
