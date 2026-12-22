import { Check } from 'lucide-react'
import { useId } from 'react'
import type { Purpose, Relationship } from '../content'
import {
  CONNECTION_REQUEST_LIMIT,
  isOwnKey,
  type OwnLine,
  type OwnLinePart,
  PART_LABELS,
  type Pool,
} from '../lib/builder'
import { cn } from '../lib/utils'
import { OwnLinesEditor, type OwnLinesHandlers, placeholderHint } from './own-lines-editor'

interface LinePickerProps {
  // Lower case: "opener"
  label: string
  pool: Pool
  pickedKey: string | null
  isRequest: boolean
  // How long the whole message would be with this line, to flag one that breaks the 300 limit
  lengthIf: (key: string) => number
  onPick: (key: string) => void
}

// Every line a part can use, to click one
export function LinePicker({ label, pool, pickedKey, isRequest, lengthIf, onPick }: LinePickerProps) {
  const id = useId()
  return (
    <section aria-labelledby={`${id}-pick`} className="space-y-2">
      <div>
        <h3 id={`${id}-pick`} className="text-sm font-medium">
          Choose the {label}
        </h3>
        <p className="text-muted-foreground text-sm">
          Click a line to use it. Picking one locks this part, so shuffling leaves it alone until you unlock it.
        </p>
      </div>
      {/* The padding leaves room for the rings, which the scrolling edge would cut off */}
      <ul className="-mx-1 max-h-72 space-y-2 overflow-y-auto p-1">
        {pool.candidates.map((candidate) => {
          const picked = candidate.key === pickedKey
          const length = isRequest ? lengthIf(candidate.key) : 0
          const over = isRequest && length > CONNECTION_REQUEST_LIMIT
          return (
            <li key={candidate.key}>
              <button
                type="button"
                aria-pressed={picked}
                onClick={() => onPick(candidate.key)}
                className={cn(
                  'bg-card hover:bg-accent focus-visible:ring-ring flex w-full cursor-pointer items-start justify-between gap-3 border p-2 text-left text-sm transition-colors focus-visible:outline-hidden focus-visible:ring-[3px]',
                  picked && 'border-primary ring-primary ring-1',
                )}
              >
                <span className="space-y-1">
                  <span className="font-typed block text-base">{candidate.text}</span>
                  {/* In a connection request every line shows its length, so the list keeps its height whichever
                      line is picked elsewhere */}
                  {(isOwnKey(candidate.key) || isRequest) && (
                    <span className="text-muted-foreground flex flex-wrap gap-x-3 text-xs">
                      {isOwnKey(candidate.key) && <span>Yours</span>}
                      {isRequest && (
                        <span className={cn(over && 'text-destructive font-medium')}>
                          Message would be {length} / {CONNECTION_REQUEST_LIMIT}
                        </span>
                      )}
                    </span>
                  )}
                </span>
                {picked && <Check className="mt-0.5 size-4 shrink-0" aria-label="Currently used" />}
              </button>
            </li>
          )
        })}
        {pool.unavailable.map((line) => (
          <li key={line.key} className="text-muted-foreground border border-dashed p-2 text-sm">
            <span className="font-typed block text-base">{line.text}</span>
            <span className="block text-xs">
              {isOwnKey(line.key) ? 'Yours. ' : ''}
              {line.reason}
            </span>
          </li>
        ))}
        {pool.candidates.length === 0 && pool.unavailable.length === 0 && (
          <li className="text-muted-foreground text-sm">There are no {label} lines for this combination yet.</li>
        )}
      </ul>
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
