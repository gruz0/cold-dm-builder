import type * as React from 'react'
import { cn } from '../lib/utils'
import { Textarea } from './ui/textarea'

interface LineFieldProps extends Omit<React.ComponentProps<'textarea'>, 'onChange'> {
  onChange: (text: string) => void
}

// One line of a message. It grows with the sentence, so all of it can be read, but it stays a single line of text:
// Enter submits the form it is in, and pasted line breaks become spaces.
export function LineField({ className, onChange, ...props }: LineFieldProps) {
  return (
    <Textarea
      rows={1}
      autoComplete="off"
      className={cn(
        'field-sizing-content min-h-9 resize-none py-[5px] not-supports-[field-sizing:content]:min-h-20 md:py-[7px]',
        className,
      )}
      onChange={(event) => onChange(event.target.value.replace(/\s*\n\s*/g, ' '))}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
        event.preventDefault()
        event.currentTarget.form?.requestSubmit()
      }}
      {...props}
    />
  )
}

// Takes the keyboard to a field further down. Focus alone does not scroll to one that is already partly in view.
export function goToField(field: HTMLTextAreaElement | null) {
  field?.focus({ preventScroll: true })
  field?.scrollIntoView({ block: 'center' })
}
