import { useEffect, useId, useRef } from 'react'
import { Button } from './ui/button'

interface ConfirmPanelProps {
  question: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
}

// Asks once before something that cannot be undone. The keyboard starts on the button that changes nothing.
export function ConfirmPanel({ question, confirmLabel, cancelLabel, onConfirm, onCancel }: ConfirmPanelProps) {
  const id = useId()
  const cancel = useRef<HTMLButtonElement>(null)

  useEffect(() => cancel.current?.focus(), [])

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would restyle the panel; the question names the group
    <div role="group" aria-labelledby={id} className="border-destructive space-y-3 border p-3">
      <p id={id} className="max-w-md text-sm wrap-anywhere">
        {question}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="destructive" onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button ref={cancel} type="button" variant="ghost" onClick={onCancel}>
          {cancelLabel}
        </Button>
      </div>
    </div>
  )
}
