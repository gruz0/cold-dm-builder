import { Check, Link } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { copyText } from '../lib/clipboard'
import { Button } from './ui/button'

// Give it the link as its key, so "copied" is never said about an earlier one
export function CopyLink({ link }: { link: string }) {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null)
  const [justCopied, setJustCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    // Emptied first, so that copying again is said again
    setResult(null)
    const copied = await copyText(link)
    setResult(copied ? 'copied' : 'failed')
    setJustCopied(copied)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setJustCopied(false), 2000)
  }

  return (
    <section className="space-y-2" aria-labelledby="share-choices">
      <h3 id="share-choices" className="text-base font-semibold">
        Share your choices
      </h3>
      <p className="text-muted-foreground max-w-md text-sm">
        The link opens the builder with the purpose, whether you’ve talked before, and the message type. Names and your
        details are not in it.
      </p>
      {/* Wraps for someone with large text on a narrow screen */}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-auto min-h-8 py-1 whitespace-normal"
        onClick={copy}
      >
        {justCopied ? <Check /> : <Link />}
        Copy a link with these choices
      </Button>
      {/* Hidden from view while empty, not removed: a region that was not there is not read out */}
      <p role="status" className={result ? 'text-muted-foreground text-sm break-words' : 'sr-only'}>
        {result === 'copied' && 'Link copied.'}
        {result === 'failed' && `Could not copy. Select the link and copy it yourself: ${link}`}
      </p>
    </section>
  )
}
