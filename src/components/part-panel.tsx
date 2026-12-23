import { Check, EyeOff, Pencil, Plus } from 'lucide-react'
import { type FormEvent, Fragment, type RefObject, useEffect, useId, useRef, useState } from 'react'
import type { Purpose, Relationship, RequestFrom } from '../content'
import {
  type Candidate,
  type EditedCopy,
  isOwnKey,
  isSameLine,
  type OwnLine,
  type OwnLinePart,
  PART_LABELS,
  type Pool,
} from '../lib/builder'
import { keepInPlace } from '../lib/scroll'
import type { LineUse } from '../lib/sent'
import { cn } from '../lib/utils'
import { goToField, LineField } from './line-field'
import { type DraftProps, OwnLinesEditor, type OwnLinesHandlers } from './own-lines-editor'
import { Button } from './ui/button'

// Saving an edited copy of a built-in line as one of the user's own
interface Copying {
  // What to start from: the line as it reads in the message
  startOf: (key: string) => string
  // What would be saved for this text, and what to say about the details in it
  read: (key: string, text: string) => EditedCopy
  // Why this text cannot be saved, or null when it can
  problemWith: (text: string) => string | null
  // Gives back the key of the new line
  save: (key: string, text: string) => string | null
  // An edit that was not saved yet, which outlives a closed panel. Undefined when there is none.
  draftOf: (key: string) => string | undefined
  // Null when it is done with
  onDraft: (key: string, text: string | null) => void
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

// The built-in line as it reads in the message, to change into one of the user's own
function CopyEditor({
  original,
  label,
  copying,
  takeFocus,
  onHide,
  onSaved,
  onCancel,
}: {
  original: string
  label: string
  copying: Copying
  // They have just opened it, so the keyboard comes here
  takeFocus: boolean
  onHide?: () => void
  onSaved: (key: string | null) => void
  onCancel: () => void
}) {
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const [error, setError] = useState<string | null>(null)
  const start = copying.startOf(original)
  // Until they type, it changes with the details in the setup card
  const draft = copying.draftOf(original) ?? start
  const { text, hint } = copying.read(original, draft)
  const unchanged = !draft.trim() || isSameLine(draft, start) || isSameLine(text, original)

  // The button that opened this is gone, so the keyboard comes here, at the end of the line
  useEffect(() => {
    if (!takeFocus) return
    const end = field.current?.value.length ?? 0
    field.current?.focus()
    field.current?.setSelectionRange(end, end)
  }, [takeFocus])

  function submit(event: FormEvent) {
    event.preventDefault()
    // Enter submits too
    if (unchanged) return
    const problem = copying.problemWith(text)
    if (problem) {
      setError(problem)
      field.current?.focus()
    } else onSaved(copying.save(original, text))
  }

  return (
    <form onSubmit={submit} className="space-y-2 p-2">
      <LineField
        ref={field}
        value={draft}
        aria-label={`Your version of this ${label}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        onChange={(text) => {
          copying.onDraft(original, text)
          setError(null)
        }}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-muted-foreground text-xs break-words">
          {hint}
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
        {onHide && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="ml-auto"
            title="Never use this line, for any purpose"
            onClick={onHide}
          >
            <EyeOff />
            Hide this line
          </Button>
        )}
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
  limit: number | null
  use: LineUse
  onPick: (key: string) => void
  // For a built-in line that can be copied
  copying?: Copying
  // For a built-in line that can be hidden
  onHide?: () => void
  // The button that leads to "Hide": the pencil, or the crossed-out eye where there is no pencil
  buttonRef: (node: HTMLButtonElement | null) => void
}

function LineRow({
  label,
  candidate,
  pool,
  pickedKey,
  length,
  limit,
  use,
  onPick,
  copying,
  onHide,
  buttonRef,
}: LineRowProps) {
  // An edit left behind when the panel closed is still there when it opens again, without taking the keyboard
  const [editing, setEditing] = useState<'opened' | 'restored' | null>(() =>
    copying?.draftOf(candidate.key) === undefined ? null : 'restored',
  )
  // The key of the line made from this one
  const [savedKey, setSavedKey] = useState<string | null>(null)
  const pencil = useRef<HTMLButtonElement>(null)
  const picked = candidate.key === pickedKey
  const own = isOwnKey(candidate.key)
  const over = length !== null && limit !== null && length > limit
  // Not said any more once that line is deleted
  const saved = savedKey !== null && [...pool.candidates, ...pool.unavailable].some((line) => line.key === savedKey)

  function close() {
    copying?.onDraft(candidate.key, null)
    setEditing(null)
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
          takeFocus={editing === 'opened'}
          onHide={
            onHide &&
            (() => {
              copying.onDraft(candidate.key, null)
              onHide()
            })
          }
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
            onClick={(event) => keepInPlace(event.currentTarget, () => onPick(candidate.key))}
            className="hover:bg-accent focus-visible:ring-ring flex min-w-0 flex-1 cursor-pointer items-start justify-between gap-3 p-2 text-left text-sm transition-colors focus-visible:outline-hidden focus-visible:ring-[3px]"
          >
            <span className="min-w-0 space-y-1">
              <span className="font-typed block text-base break-words">{candidate.text}</span>
              {/* In a connection request every line shows its length, so the list keeps its height whichever
                  line is picked elsewhere */}
              {(own || candidate.onlyWhenChosen || length !== null || use.copied > 0) && (
                <span className="text-muted-foreground flex flex-wrap gap-x-3 text-xs">
                  {own && <span>Yours</span>}
                  {candidate.onlyWhenChosen && <span>Only when you choose it</span>}
                  {length !== null && (
                    <span className={cn(over && 'text-destructive font-medium')}>
                      Message would be {length} / {limit}
                    </span>
                  )}
                  {use.copied > 0 && (
                    <span className="tabular-nums">
                      Copied {use.copied}, replies {use.replies}
                    </span>
                  )}
                </span>
              )}
            </span>
            {picked && <Check className="mt-0.5 size-4 shrink-0" aria-label="Currently used" />}
          </button>
          {(copying || onHide) && (
            <div className="flex gap-1 p-1">
              {copying && (
                <Button
                  ref={(node) => {
                    pencil.current = node
                    buttonRef(node)
                  }}
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`${onHide ? 'Edit a copy of, or hide,' : 'Edit a copy of'} “${candidate.text}”`}
                  title={onHide ? 'Edit a copy, or hide it' : 'Edit a copy'}
                  onClick={() => setEditing('opened')}
                >
                  <Pencil />
                </Button>
              )}
              {/* The editor has it too, so a line that can be edited has one button */}
              {onHide && !copying && <HideButton text={candidate.text} onHide={onHide} buttonRef={buttonRef} />}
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
  // Of a connection request, or null when the length does not matter
  limit: number | null
  // How long the whole message would be with this line, to flag one that is over the limit
  lengthIf: (key: string) => number
  // How often this line was copied and answered
  usageOf: (key: string) => LineUse
  onPick: (key: string) => void
  // Left out for a part whose built-in lines are not worth editing
  copying?: Copying
  // Left out for a part that has no built-in lines
  hiding?: Hiding
  // Takes the keyboard to the field for a line of your own, which is below a list that can be long
  onWrite: () => void
}

// Where a line was until it was hidden. The button is beside the text and not at the end of the row, where the button
// that hid the line was, so a double click does not bring it straight back.
function HiddenNotice({
  text,
  onUndo,
  undoRef,
}: {
  text: string
  onUndo: () => void
  undoRef: RefObject<HTMLButtonElement | null>
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border border-dashed p-2">
      <p className="text-muted-foreground min-w-0 text-sm break-words">Hidden: “{text}”</p>
      <Button
        ref={undoRef}
        type="button"
        variant="outline"
        size="sm"
        aria-label={`Undo hiding “${text}”`}
        onClick={onUndo}
      >
        Undo
      </Button>
    </li>
  )
}

// Every line a part can use, to click one
export function LinePicker({
  label,
  pool,
  pickedKey,
  limit,
  lengthIf,
  usageOf,
  onPick,
  copying,
  hiding,
  onWrite,
}: LinePickerProps) {
  const id = useId()
  // With nothing left to choose, the hidden lines are what the person came for
  const [hiddenOpen, setHiddenOpen] = useState(pool.candidates.length === 0)
  // By line. A line has one of the two: the button that leads to "Hide" in the list, or "Show again" among the hidden ones.
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  // The last line hidden here, and the line after it, so it can be brought back from where it was
  const [justHidden, setJustHidden] = useState<{ key: string; beforeKey: string | undefined } | null>(null)
  const undoButton = useRef<HTMLButtonElement>(null)

  const buttonRef = (key: string) => (node: HTMLButtonElement | null) => {
    if (node) buttons.current.set(key, node)
    else buttons.current.delete(key)
  }

  function hide(key: string) {
    const keys = [...pool.candidates, ...pool.unavailable].map((line) => line.key)
    setJustHidden({ key, beforeKey: keys[keys.indexOf(key) + 1] })
    hiding?.hide(key)
    // The button that was clicked went with its line
    setTimeout(() => undoButton.current?.focus())
  }

  function show(key: string) {
    const keys = pool.hidden.map((line) => line.key)
    const index = keys.indexOf(key)
    hiding?.show(key)
    // To the next hidden line, or the one before it. After the last one, to the line itself.
    const next = keys[index + 1] ?? keys[index - 1] ?? key
    setTimeout(() => buttons.current.get(next)?.focus())
  }

  function undo(key: string) {
    setJustHidden(null)
    hiding?.show(key)
    setTimeout(() => buttons.current.get(key)?.focus())
  }

  // Not said any more once that line is back
  const undoable = justHidden && pool.hidden.find((line) => line.key === justHidden.key)
  const notice = undoable && (
    <HiddenNotice text={undoable.text} onUndo={() => undo(undoable.key)} undoRef={undoButton} />
  )
  const lineAfter =
    notice && [...pool.candidates, ...pool.unavailable].find((line) => line.key === justHidden?.beforeKey)?.key

  return (
    <section aria-labelledby={`${id}-pick`} className="space-y-2">
      <div>
        <h3 id={`${id}-pick`} className="text-base font-semibold">
          Choose the {label}
        </h3>
        <p className="text-muted-foreground text-sm">
          Picking a line locks it.
          {copying && ' Use the pencil to change or hide one.'}
          {hiding && !copying && ' Use the crossed-out eye to hide one.'}
        </p>
        {/* Wraps for someone with large text on a narrow screen */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-2 h-auto min-h-8 max-w-full whitespace-normal"
          onClick={onWrite}
        >
          <Plus />
          Write your own
        </Button>
      </div>
      {/* No scrolling box of its own: where scrollbars are hidden, a cut-off list looks like the whole list */}
      <ul className="space-y-2">
        {pool.candidates.map((candidate) => (
          <Fragment key={candidate.key}>
            {lineAfter === candidate.key && notice}
            <LineRow
              label={label}
              candidate={candidate}
              pool={pool}
              pickedKey={pickedKey}
              length={limit === null ? null : lengthIf(candidate.key)}
              limit={limit}
              use={usageOf(candidate.key)}
              onPick={onPick}
              copying={isOwnKey(candidate.key) ? undefined : copying}
              onHide={hiding && !isOwnKey(candidate.key) ? () => hide(candidate.key) : undefined}
              buttonRef={buttonRef(candidate.key)}
            />
          </Fragment>
        ))}
        {pool.unavailable.map((line) => (
          <Fragment key={line.key}>
            {lineAfter === line.key && notice}
            <li className="text-muted-foreground flex items-start border border-dashed text-sm">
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
          </Fragment>
        ))}
        {!lineAfter && notice}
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
          <summary className="focus-visible:ring-ring cursor-pointer text-sm font-medium focus-visible:outline-hidden focus-visible:ring-[3px]">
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

interface PartPanelProps extends OwnLinesHandlers, DraftProps {
  part: OwnLinePart
  // Off for an opener that was switched off: its lines cannot be picked, but your own can still be written
  on: boolean
  pool: Pool
  pickedKey: string | null
  // Of a connection request, or null when the length does not matter
  limit: number | null
  // How long the whole message would be with this line, to flag one that is over the limit
  lengthIf: (key: string) => number
  usageOf: (key: string) => LineUse
  purpose: Purpose
  relationship: Relationship
  // Who sent the connection request
  requestFrom: RequestFrom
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
  limit,
  lengthIf,
  usageOf,
  purpose,
  relationship,
  requestFrom,
  ownLines,
  onPick,
  copying,
  hiding,
  draft,
  onDraftChange,
  onAdd,
  repeatOf,
  onEdit,
  onToggleDmOnly,
  onRequestFromChange,
  onRemove,
  onRestore,
}: PartPanelProps) {
  const label = PART_LABELS[part].toLowerCase()
  const draftField = useRef<HTMLTextAreaElement>(null)

  return (
    <div className="space-y-5">
      {on ? (
        <LinePicker
          label={label}
          pool={pool}
          pickedKey={pickedKey}
          limit={limit}
          lengthIf={lengthIf}
          usageOf={usageOf}
          onPick={onPick}
          copying={copying}
          hiding={hiding}
          onWrite={() => goToField(draftField.current)}
        />
      ) : (
        <p className="text-muted-foreground text-sm">
          Switch the {label} on to choose one. You can still write your own below.
        </p>
      )}

      <OwnLinesEditor
        draftField={draftField}
        part={part}
        purpose={purpose}
        relationship={relationship}
        requestFrom={requestFrom}
        lines={ownLines.filter((line) => line.purposeId === purpose.id && line.part === part)}
        draft={draft}
        onDraftChange={onDraftChange}
        onAdd={onAdd}
        repeatOf={repeatOf}
        onEdit={onEdit}
        onToggleDmOnly={onToggleDmOnly}
        onRequestFromChange={onRequestFromChange}
        onRemove={onRemove}
        onRestore={onRestore}
      />
    </div>
  )
}
