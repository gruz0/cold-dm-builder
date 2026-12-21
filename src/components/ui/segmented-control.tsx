import * as RadioGroupPrimitive from '@radix-ui/react-radio-group'

import { cn } from '../../lib/utils'

interface SegmentedControlProps<T extends string> {
  // The id of the visible label that names the group
  labelledBy: string
  value: T
  options: { value: T; label: string }[]
  onValueChange: (value: T) => void
  className?: string
}

// One choice out of a few, all in view. A radio group underneath, so the arrow keys move between them.
function SegmentedControl<T extends string>({
  labelledBy,
  value,
  options,
  onValueChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <RadioGroupPrimitive.Root
      aria-labelledby={labelledBy}
      value={value}
      onValueChange={(next) => onValueChange(next as T)}
      className={cn('bg-muted grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-1 rounded-lg p-1', className)}
    >
      {options.map((option) => (
        <RadioGroupPrimitive.Item
          key={option.value}
          value={option.value}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground cursor-pointer rounded-sm px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-[3px]"
        >
          {option.label}
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  )
}

export { SegmentedControl }
