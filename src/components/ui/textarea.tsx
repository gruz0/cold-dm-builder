import type * as React from 'react'

import { cn } from '../../lib/utils'

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground border-input bg-card font-typed w-full min-w-0 border px-3 py-2 text-base transition-[color,box-shadow]',
        'focus-visible:border-ring focus-visible:ring-ring focus-visible:outline-hidden focus-visible:ring-[3px]',
        'aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  )
}

export { Textarea }
