import { ArrowRight, Check } from 'lucide-react'
import { Button } from './ui/button'

interface UseExampleProps {
  // The id of the message, so a screen reader can tell the buttons apart
  messageId: string
  used: boolean
  // Null in the HTML that is there before the app starts: the button takes its room but cannot be used yet
  onUse: (() => void) | null
}

export function UseExample({ messageId, used, onUse }: UseExampleProps) {
  return (
    <div inert={!onUse}>
      <Button
        type="button"
        variant={used ? 'on' : 'outline'}
        size="sm"
        aria-describedby={messageId}
        onClick={onUse ?? undefined}
      >
        {used ? <Check /> : <ArrowRight />}
        {used ? 'Using this one' : 'Use this one'}
      </Button>
    </div>
  )
}
