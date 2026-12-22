import { Check, EyeOff, Pencil } from 'lucide-react'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import type { Purpose, Relationship } from '../content'
import {
  type Candidate,
  CONNECTION_REQUEST_LIMIT,
  isOwnKey,
  isSameLine,
  type OwnLine,
  type OwnLinePart,
  PART_LABELS,
  type Pool,
  placeholdersIn,
} from '../lib/builder'
import { cn } from '../lib/utils'
import { LineField } from './line-field'
import { OwnLinesEditor, type OwnLinesHandlers, placeholderHint } from './own-lines-editor'
import { Button } from './ui/button'

// Saving an edited copy of a built-in line as one of the user's own
interface Copying {
  // Why this text cannot be saved, or null when it can
  problemWith: (text: string) => string | null
  // Gives back the key of the new line
  save: (key: string, text: string) => string | null
}

// Taking built-in lines out of play, and putting them back
export interface Hiding {
  hide: (key: string) => void
  show: (key: string) => void
}

function HideButton({
  text,
  onHide,
  buttonRef,
}: {
  text: string
  onHide: () => void
  buttonRef: (node: HTMLButtonElement | null) => void
}) {
  return (
    <Button
      ref={buttonRef}
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={`Hide “${text}”`}
      title="Never use this line"
      onClick={onHide}
    >
      <EyeOff />
    </Button>
  )
}

// The built-in line as it is written, placeholders and all, to change into one of the user's own
function CopyEditor({
  original,
  label,
  copying,
  onSaved,
  onCancel,
}: {
  original: string
  label: string
  copying: Copying
  onSaved: (key: string | null) => void
  onCancel: () => void
}) {
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const [draft, setDraft] = useState(original)
  const [error, setError] = useState<string | null>(null)
  const placeholders = [...new Set(placeholdersIn(original))].map((name) => `{${name}}`)
  const unchanged = !draft.trim() || isSameLine(draft, original)

  // The button that opened this is gone, so the keyboard comes here, at the end of the line
  useEffect(() => {
    field.current?.focus()
    field.current?.setSelectionRange(original.length, original.length)
  }, [original])

  function submit(event: FormEvent) {
    event.preventDefault()
    // Enter submits too
    if (unchanged) return
    const problem = copying.problemWith(draft)
    if (problem) setError(problem)
    else onSaved(copying.save(original, draft))
  }

  return (
    <form onSubmit={submit} className="space-y-2 p-2">
      <LineField
        ref={field}
        value={draft}
        aria-label={`Your version of this ${label}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : placeholders.length > 0 ? `${id}-hint` : undefined}
        onChange={(text) => {
          setDraft(text)
          setError(null)
        }}
      />
      {placeholders.length > 0 && (
        <p id={`${id}-hint`} className="text-muted-foreground text-xs">
          Your details go where it says {placeholders.join(' and ')}.
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-destructive text-sm break-words">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" variant="outline" disabled={unchanged}>
          Save to my lines
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

interface LineRowProps {
  label: string
  candidate: Candidate
  pool: Pool
  pickedKey: string | null
  // Of the whole message with this line, in a connection request
  length: number | null
  onPick: (key: string) => void
  // For a built-in line that can be copied
  copying?: Copying
  // For a built-in line that can be hidden
  onHide?: () => void
  hideRef: (node: HTMLButtonElement | null) => void
}

function LineRow({ label, candidate, pool, pickedKey, length, onPick, copying, onHide, hideRef }: LineRowProps) {
  const [editing, setEditing] = useState(false)
  // The key of the line made from this one
  const [savedKey, setSavedKey] = useState<string | null>(null)
  const pencil = useRef<HTMLButtonElement>(null)
  const picked = candidate.key === pickedKey
  const own = isOwnKey(candidate.key)
  const over = length !== null && length > CONNECTION_REQUEST_LIMIT
  // Not said any more once that line is deleted
  const saved = savedKey !== null && [...pool.candidates, ...pool.unavailable].some((line) => line.key === savedKey)

  function close() {
    setEditing(false)
    // The button is not there until the editor has gone
    setTimeout(() => pencil.current?.focus())
  }

  return (
    <li className={cn('bg-card border', picked && 'border-primary ring-primary ring-1')}>
      {editing && copying ? (
        <CopyEditor
          original={candidate.key}
          label={label}
          copying={copying}
          onSaved={(key) => {
            setSavedKey(key)
            close()
          }}
          onCancel={close}
        />
      ) : (
        <div className="flex items-start">
          <button
            type="button"
            aria-pressed={picked}
            onClick={() => onPick(candidate.key)}
            className="hover:bg-accent focus-visible:ring-ring flex min-w-0 flex-1 cursor-pointer items-start justify-between gap-3 p-2 text-left text-sm transition-colors focus-visible:outline-hidden focus-visible:ring-[3px]"
          >
            <span className="min-w-0 space-y-1">
              <span className="font-typed block text-base break-words">{candidate.text}</span>
              {/* In a connection request every line shows its length, so the list keeps its height whichever
                  line is picked elsewhere */}
              {(own || length !== null) && (
                <span className="text-muted-foreground flex flex-wrap gap-x-3 text-xs">
                  {own && <span>Yours</span>}
                  {length !== null && (
                    <span className={cn(over && 'text-destructive font-medium')}>
                      Message would be {length} / {CONNECTION_REQUEST_LIMIT}
                    </span>
                  )}
                </span>
              )}
            </span>
            {picked && <Check className="mt-0.5 size-4 shrink-0" aria-label="Currently used" />}
          </button>
          {(copying || onHide) && (
            <div className="flex p-1">
              {copying && (
                <Button
                  ref={pencil}
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit a copy of “${candidate.text}”`}
                  title="Edit a copy"
                  onClick={() => setEditing(true)}
                >
                  <Pencil />
                </Button>
              )}
              {onHide && <HideButton text={candidate.text} onHide={onHide} buttonRef={hideRef} />}
            </div>
          )}
        </div>
      )}
      {saved && !editing && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 pb-2">
          <p className="text-muted-foreground text-xs">
            Your version is in the list below{savedKey === pickedKey ? ' and in the message' : ''}.
          </p>
          {onHide && (
            <Button type="button" variant="outline" size="sm" onClick={onHide}>
              Hide the original
            </Button>
          )}
        </div>
      )}
    </li>
  )
}

interface LinePickerProps {
  // Lower case: "opener"
  label: string
  pool: Pool
  pickedKey: string | null
  isRequest: boolean
  // How long the whole message would be with this line, to flag one that breaks the 300 limit
  lengthIf: (key: string) => number
  onPick: (key: string) => void
  // Left out for a part whose built-in lines are not worth editing
  copying?: Copying
  // Left out for a part that has no built-in lines
  hiding?: Hiding
}

// Every line a part can use, to click one
export function LinePicker({ label, pool, pickedKey, isRequest, lengthIf, onPick, copying, hiding }: LinePickerProps) {
  const id = useId()
  // With nothing left to choose, the hidden lines are what the person came for
  const [hiddenOpen, setHiddenOpen] = useState(pool.candidates.length === 0)
  // By line. A line has one of the two: "Hide" in the list, or "Show again" among the hidden ones.
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const summary = useRef<HTMLElement>(null)

  const buttonRef = (key: string) => (node: HTMLButtonElement | null) => {
    if (node) buttons.current.set(key, node)
    else buttons.current.delete(key)
  }

  // The button that was clicked is about to go, so the keyboard moves to the next line's, or the one before it
  function neighbour(keys: string[], key: string): string | undefined {
    const index = keys.indexOf(key)
    return keys[index + 1] ?? keys[index - 1]
  }

  function hide(key: string) {
    const builtIn = [...pool.candidates, ...pool.unavailable]
      .map((line) => line.key)
      .filter((other) => !isOwnKey(other))
    const next = neighbour(builtIn, key)
    hiding?.hide(key)
    setTimeout(() => (next === undefined ? summary.current : buttons.current.get(next))?.focus())
  }

  function show(key: string) {
    const next = neighbour(
      pool.hidden.map((line) => line.key),
      key,
    )
    hiding?.show(key)
    // After the last one, to the line itself
    setTimeout(() => buttons.current.get(next ?? key)?.focus())
  }

  return (
    <section aria-labelledby={`${id}-pick`} className="space-y-2">
      <div>
        <h3 id={`${id}-pick`} className="text-base font-semibold">
          Choose the {label}
        </h3>
        <p className="text-muted-foreground text-sm">
          Select a line to use it. Picking one locks this part, so shuffling leaves it alone until you unlock it.
          {copying && ' The pencil edits a copy and saves it to your own lines.'}
          {hiding && ' The crossed-out eye hides a line you would never send, for every purpose that has it.'}
        </p>
      </div>
      {/* No scrolling box of its own: where scrollbars are hidden, a cut-off list looks like the whole list */}
      <ul className="space-y-2">
        {pool.candidates.map((candidate) => (
          <LineRow
            key={candidate.key}
            label={label}
            candidate={candidate}
            pool={pool}
            pickedKey={pickedKey}
            length={isRequest ? lengthIf(candidate.key) : null}
            onPick={onPick}
            copying={isOwnKey(candidate.key) ? undefined : copying}
            onHide={hiding && !isOwnKey(candidate.key) ? () => hide(candidate.key) : undefined}
            hideRef={buttonRef(candidate.key)}
          />
        ))}
        {pool.unavailable.map((line) => (
          <li key={line.key} className="text-muted-foreground flex items-start border border-dashed text-sm">
            <div className="min-w-0 flex-1 p-2">
              <span className="font-typed block text-base break-words">{line.text}</span>
              <span className="block text-xs">
                {isOwnKey(line.key) ? 'Yours. ' : ''}
                {line.reason}
              </span>
            </div>
            {hiding && !isOwnKey(line.key) && (
              <div className="p-1">
                <HideButton text={line.text} onHide={() => hide(line.key)} buttonRef={buttonRef(line.key)} />
              </div>
            )}
          </li>
        ))}
        {pool.candidates.length === 0 && pool.unavailable.length === 0 && (
          <li className="text-muted-foreground text-sm">
            {pool.hidden.length > 0
              ? `You hid every ${label} here. Show one again, or write your own below.`
              : `There are no ${label} lines for this combination yet.`}
          </li>
        )}
      </ul>
      {hiding && pool.hidden.length > 0 && (
        <details open={hiddenOpen} onToggle={(event) => setHiddenOpen(event.currentTarget.open)}>
          <summary
            ref={summary}
            className="focus-visible:ring-ring cursor-pointer text-sm font-medium focus-visible:outline-hidden focus-visible:ring-[3px]"
          >
            Hidden ({pool.hidden.length})
          </summary>
          <div className="mt-2 space-y-2">
            <p className="text-muted-foreground text-sm">These are never used, for any purpose.</p>
            <ul className="space-y-2">
              {pool.hidden.map((line) => (
                <li
                  key={line.key}
                  className="text-muted-foreground flex items-start justify-between gap-3 border border-dashed p-2 text-sm"
                >
                  <span className="font-typed min-w-0 text-base break-words">{line.text}</span>
                  <Button
                    ref={buttonRef(line.key)}
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`Show again: “${line.text}”`}
                    onClick={() => show(line.key)}
                  >
                    Show again
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        </details>
      )}
    </section>
  )
}

interface PartPanelProps extends OwnLinesHandlers {
  part: OwnLinePart
  // Off for an opener that was switched off: its lines cannot be picked, but your own can still be written
  on: boolean
  pool: Pool
  pickedKey: string | null
  isRequest: boolean
  // How long the whole message would be with this line, to flag one that breaks the 300 limit
  lengthIf: (key: string) => number
  purpose: Purpose
  relationship: Relationship
  ownLines: OwnLine[]
  onPick: (key: string) => void
  copying: Copying
  hiding: Hiding
}

// Every line this part can use, built-in and the user's own, to pick one by hand, and the user's own lines to edit
export function PartPanel({
  part,
  on,
  pool,
  pickedKey,
  isRequest,
  lengthIf,
  purpose,
  relationship,
  ownLines,
  onPick,
  copying,
  hiding,
  onAdd,
  onEdit,
  onToggleDmOnly,
  onRemove,
  onRestore,
}: PartPanelProps) {
  const label = PART_LABELS[part].toLowerCase()

  return (
    <div className="space-y-5">
      {on ? (
        <LinePicker
          label={label}
          pool={pool}
          pickedKey={pickedKey}
          isRequest={isRequest}
          lengthIf={lengthIf}
          onPick={onPick}
          copying={copying}
          hiding={hiding}
        />
      ) : (
        <p className="text-muted-foreground text-sm">
          Switch the {label} on to choose one. You can still write your own below.
        </p>
      )}

      <div className="space-y-2">
        <p className="text-muted-foreground text-sm">{placeholderHint(purpose)}</p>
        <OwnLinesEditor
          part={part}
          purpose={purpose}
          relationship={relationship}
          lines={ownLines.filter((line) => line.purposeId === purpose.id && line.part === part)}
          onAdd={onAdd}
          onEdit={onEdit}
          onToggleDmOnly={onToggleDmOnly}
          onRemove={onRemove}
          onRestore={onRestore}
        />
      </div>
    </div>
  )
}
