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
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        title="Copy a link that opens the builder with these choices"
        onClick={copy}
      >
        {justCopied ? <Check /> : <Link />}
        Copy link
      </Button>
      {/* Last in the heading's row, on a line of its own, so the buttons stay where they are */}
      {/* Hidden from view while empty, not removed: a region that was not there is not read out */}
      <p role="status" className={result ? 'text-muted-foreground order-last w-full text-sm break-words' : 'sr-only'}>
        {result === 'copied' &&
          'Link copied. It opens the builder with the choices you made here. Names and your details are not in it.'}
        {result === 'failed' && `Could not copy. Select the link and copy it yourself: ${link}`}
      </p>
    </>
  )
}
