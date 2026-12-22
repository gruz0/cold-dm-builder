import { Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { describeReset, NO_RESET, RESET_ITEMS, type ResetChoice, type ResetItem } from '../lib/reset'
import { ConfirmPanel } from './confirm-panel'
import { Button } from './ui/button'

interface DangerZoneProps {
  // What there is to delete for each item. An item with nothing to delete cannot be chosen.
  counts: Record<ResetItem, number>
  onDelete: (choice: ResetChoice) => void
}

const ITEMS: Record<ResetItem, { label: string; hint: (count: number) => string }> = {
  ownLines: {
    label: 'Your openers, context lines and asks',
    hint: (count) => (count ? `${count} you wrote, for all purposes` : 'None yet'),
  },
  signoffLines: { label: 'Your sign-off lines', hint: (count) => (count ? `${count} you wrote` : 'None yet') },
  psLines: { label: 'Your P.S. lines', hint: (count) => (count ? `${count} you wrote` : 'None yet') },
  hiddenLines: {
    label: 'Your hidden lines',
    hint: (count) => (count ? `${count} hidden. Deleting this list brings back every line on it.` : 'None yet'),
  },
  sentMessages: {
    label: 'Your copied messages',
    hint: (count) =>
      count
        ? `${count} saved, with the lines used (even ones you’ve deleted since) and any replies you marked. “Save as a file” keeps them, “Copy setup” doesn’t.`
        : 'None yet',
  },
  name: { label: 'Your name', hint: (count) => (count ? 'The name under your sign-off' : 'Not entered') },
  details: {
    label: 'Your roles, company, kind of company and what you do',
    hint: (count) => (count ? 'And the a/an choice for each role' : 'Not entered'),
  },
  choices: {
    label: 'Your choices',
    hint: () =>
      'Purpose, whether you’ve talked before, who sent the request, message type, LinkedIn Premium, which parts are on, line breaks and locks. The first questions come back.',
  },
}

// Deletes what the person picks, after asking once. Choosing everything is a full reset.
export function DangerZone({ counts, onDelete }: DangerZoneProps) {
  const [choice, setChoice] = useState<ResetChoice>(NO_RESET)
  const [confirming, setConfirming] = useState(false)
  const [deleted, setDeleted] = useState<string | null>(null)
  const result = useRef<HTMLParagraphElement>(null)
  const deleteButton = useRef<HTMLButtonElement>(null)

  const available = RESET_ITEMS.filter((item) => counts[item] > 0)
  const chosen = available.filter((item) => choice[item])
  // A choice for an item that has since been emptied does not count
  const effective: ResetChoice = Object.fromEntries(
    RESET_ITEMS.map((item) => [item, choice[item] && counts[item] > 0]),
  ) as ResetChoice
  const everything = available.length > 0 && chosen.length === available.length

  function toggle(item: ResetItem, checked: boolean) {
    setChoice({ ...choice, [item]: checked })
    setConfirming(false)
    setDeleted(null)
  }

  function toggleAll(checked: boolean) {
    setChoice(Object.fromEntries(RESET_ITEMS.map((item) => [item, checked && counts[item] > 0])) as ResetChoice)
    setConfirming(false)
    setDeleted(null)
  }

  function remove() {
    const summary = describeReset(effective, counts)
    onDelete(effective)
    setChoice(NO_RESET)
    setConfirming(false)
    setDeleted(summary)
    // The button that was clicked is gone, so the keyboard goes to the result
    queueMicrotask(() => result.current?.focus())
  }

  return (
    <section className="space-y-4" aria-labelledby="danger-zone">
      <div className="space-y-2">
        <h3 id="danger-zone" className="text-destructive text-base font-semibold">
          Danger zone: delete what is saved here
        </h3>
        <p className="text-muted-foreground max-w-md text-sm">
          Choose what to delete from this browser. It can’t be undone. To keep a copy first, use “Save as a file”.
        </p>
      </div>

      <fieldset className="space-y-3">
        <legend className="sr-only">What to delete</legend>
        {RESET_ITEMS.map((item) => {
          const disabled = counts[item] === 0
          return (
            <label
              key={item}
              className={`flex items-start gap-3 text-sm ${disabled ? 'opacity-50' : 'cursor-pointer'}`}
            >
              <input
                type="checkbox"
                className="accent-destructive mt-0.5 size-4 shrink-0"
                checked={choice[item] && !disabled}
                disabled={disabled}
                onChange={(event) => toggle(item, event.target.checked)}
              />
              <span>
                <span className="block font-medium">{ITEMS[item].label}</span>
                <span className="text-muted-foreground block max-w-md">{ITEMS[item].hint(counts[item])}</span>
              </span>
            </label>
          )
        })}

        <label
          className={`flex items-center gap-3 border-t pt-3 text-sm font-medium ${available.length === 0 ? 'opacity-50' : 'cursor-pointer'}`}
        >
          <input
            type="checkbox"
            className="accent-destructive size-4 shrink-0"
            checked={everything}
            disabled={available.length === 0}
            onChange={(event) => toggleAll(event.target.checked)}
          />
          Everything: a full reset
        </label>
      </fieldset>

      {!confirming && (
        <Button
          ref={deleteButton}
          type="button"
          variant="outline"
          disabled={chosen.length === 0}
          onClick={() => setConfirming(true)}
        >
          <Trash2 />
          Delete selected
        </Button>
      )}

      {confirming && (
        <ConfirmPanel
          question={`Delete ${describeReset(effective, counts)}? This can’t be undone.`}
          confirmLabel="Delete selected"
          cancelLabel="Keep everything"
          onConfirm={remove}
          onCancel={() => {
            setConfirming(false)
            queueMicrotask(() => deleteButton.current?.focus())
          }}
        />
      )}

      <p ref={result} tabIndex={-1} role="status" className="text-muted-foreground text-sm outline-none">
        {deleted ? `Deleted ${deleted}.` : null}
      </p>
    </section>
  )
}
