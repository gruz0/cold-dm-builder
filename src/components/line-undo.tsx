import { type ReactNode, useId, useRef, useState } from 'react'
import { cn } from '../lib/utils'
import { Button } from './ui/button'

interface Line {
  id: string
  text: string
}

interface LineUndoOptions<L extends Line> {
  lines: L[]
  onRemove: (id: string) => void
  // Puts a line back before the one with this id, or at the end
  onRestore: (line: L, beforeId: string | null) => void
}

interface LineUndo<L extends Line> {
  // For each line's text field. Leaving a field empty deletes its line.
  fieldProps: (line: L) => { id: string; onFocus: () => void; onBlur: () => void }
  // For each line's delete button
  remove: (line: L) => void
  // Goes under the list, and is always there so that a screen reader hears it change
  bar: ReactNode
}

// Deleting one of your own lines happens at once, and the last one can be brought back
export function useLineUndo<L extends Line>({ lines, onRemove, onRestore }: LineUndoOptions<L>): LineUndo<L> {
  const prefix = useId()
  const [deleted, setDeleted] = useState<{ line: L; beforeId: string | null } | null>(null)
  // What a field said before it was emptied
  const textAtFocus = useRef('')
  const undoButton = useRef<HTMLButtonElement>(null)

  const fieldId = (id: string) => `${prefix}-${id}`

  function drop(line: L, text: string) {
    const index = lines.findIndex((candidate) => candidate.id === line.id)
    setDeleted(text.trim() ? { line: { ...line, text }, beforeId: lines[index + 1]?.id ?? null } : null)
    onRemove(line.id)
  }

  function undo() {
    if (!deleted) return
    onRestore(deleted.line, deleted.beforeId)
    setDeleted(null)
    // The button is gone, so the keyboard goes to the line it brought back
    queueMicrotask(() => document.getElementById(fieldId(deleted.line.id))?.focus())
  }

  return {
    fieldProps: (line) => ({
      id: fieldId(line.id),
      onFocus: () => {
        textAtFocus.current = line.text
      },
      onBlur: () => {
        if (!line.text.trim()) drop(line, textAtFocus.current)
      },
    }),
    remove: (line) => {
      drop(line, line.text)
      // The delete button went with its line
      queueMicrotask(() => undoButton.current?.focus())
    },
    bar: (
      <div className={cn(deleted ? 'flex flex-wrap items-center gap-x-3 gap-y-1' : 'sr-only')}>
        <p role="status" className="text-muted-foreground min-w-0 text-sm break-words">
          {deleted ? `Deleted: “${deleted.line.text}”` : null}
        </p>
        {deleted && (
          <Button ref={undoButton} type="button" variant="outline" size="sm" onClick={undo}>
            Undo
          </Button>
        )}
      </div>
    ),
  }
}
