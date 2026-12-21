import { Plus, Trash2 } from 'lucide-react'
import { type FormEvent, type ReactNode, useState } from 'react'
import type { Pool, PsLine } from '../lib/builder'
import { LinePicker } from './part-panel'
import { Button } from './ui/button'
import { Input } from './ui/input'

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
  onAdd: (text: string) => void
  onEdit: (id: string, text: string) => void
  onRemove: (id: string) => void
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
  onAdd,
  onEdit,
  onRemove,
}: SimpleLinesPanelProps) {
  const [draft, setDraft] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft.trim()) return
    onAdd(draft)
    setDraft('')
  }

  return (
    <div className="space-y-5">
      {on && pool.candidates.length > 0 && (
        <LinePicker
          label={noun}
          pool={pool}
          pickedKey={pickedKey}
          isRequest={isRequest}
          lengthIf={lengthIf}
          onPick={onPick}
        />
      )}

      <section className="space-y-2">
        <div>
          <h3 className="text-sm font-medium">{heading}</h3>
          <p className="text-muted-foreground text-sm">{on ? introOn : introOff}</p>
        </div>

        {lines.length > 0 ? (
          <ul className="space-y-2">
            {lines.map((line, index) => (
              <li key={line.id} className="flex gap-2">
                <Input
                  value={line.text}
                  aria-label={`${noun} line ${index + 1}`}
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
                  aria-label={`Delete ${noun} line ${index + 1}`}
                  onClick={() => onRemove(line.id)}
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
              <ul className="space-y-1 italic">
                {examples.map((example) => (
                  <li key={example}>{example}</li>
                ))}
              </ul>
            </div>
          )
        )}

        <form onSubmit={submit} className="flex gap-2">
          <Input
            value={draft}
            aria-label={`New ${noun} line`}
            placeholder={placeholder}
            autoComplete="off"
            onChange={(event) => setDraft(event.target.value)}
          />
          <Button type="submit" variant="outline" disabled={!draft.trim()}>
            <Plus />
            Add
          </Button>
        </form>
      </section>
    </div>
  )
}
