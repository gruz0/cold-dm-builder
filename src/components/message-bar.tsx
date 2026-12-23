import { ArrowUp, Check, Copy } from 'lucide-react'
import { Button } from './ui/button'

interface MessageBarProps {
  characters: number
  // Of a connection request, or null when the length does not matter
  limit: number | null
  // What the card says under the count, which is off the screen too. Not its advice for a message over the limit, which
  // is about "Shuffle all".
  notice: string | null
  // The id of that text in the card, which says why "Copy" does not work
  noticeId: string
  complete: boolean
  copied: boolean
  onShowMessage: () => void
  onCopy: () => void
}

// On a narrow screen the message is above the rows, and a long list of lines takes it off the screen. This stays at the
// bottom while a list is open. It sticks inside the column of rows, so it never covers anything else.
export function MessageBar({
  characters,
  limit,
  notice,
  noticeId,
  complete,
  copied,
  onShowMessage,
  onCopy,
}: MessageBarProps) {
  const over = limit === null ? 0 : characters - limit
  const said = notice ?? (over > 0 ? 'Choose a shorter line here or in another part.' : null)
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would restyle the bar
    <div
      role="group"
      aria-label="Your message"
      data-message-bar
      className="message-bar bg-background border-foreground z-10 space-y-1 border-t py-2 lg:hidden"
    >
      {/* Read out where the card shows it */}
      {said && (
        <p aria-hidden className="text-muted-foreground text-sm">
          {said}
        </p>
      )}
      {/* Wraps for someone with large text, and the count is never narrower than its longest word */}
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 text-sm leading-tight tabular-nums">
          {limit === null ? `${characters} characters` : `${characters} / ${limit}`}
          {over > 0 && <span className="text-destructive block font-medium">{over} over</span>}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={onShowMessage}>
          {/* On the narrowest screens the count needs the room */}
          <ArrowUp className="max-[22.5rem]:hidden" />
          See message
        </Button>
        {/* The same as the one in the card's heading */}
        <Button
          type="button"
          size="sm"
          className="aria-disabled:hover:bg-primary min-w-24 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          aria-disabled={!complete}
          aria-describedby={complete ? undefined : noticeId}
          onClick={onCopy}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
    </div>
  )
}
