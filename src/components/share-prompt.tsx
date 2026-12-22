import { Check, Link, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { trackEvent } from '../analytics'
import { copyText } from '../lib/clipboard'
import { nextShareState, type ShareEvent, type ShareState } from '../lib/share'
import { SHARE_URL } from '../lib/site'
import { clearShareAsked, loadShareAsked, saveShareAsked } from '../lib/storage'
import { Button } from './ui/button'

// Coming back with a click on a button fires "focus" before the click. The line would push that button away from under
// the pointer, so it waits for the click to finish.
const RETURN_DELAY = 300

interface Share {
  shown: boolean
  send: (event: ShareEvent) => void
  // Forgets that it was shown
  reset: () => void
}

export function useShare(): Share {
  const [state, setState] = useState<ShareState>(() => (loadShareAsked() ? 'done' : 'idle'))

  useEffect(() => {
    if (state === 'shown') saveShareAsked()
  }, [state])

  // A phone or another tab hides the page. Another window next to this one only takes the focus.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const onLeave = () => setState((current) => nextShareState(current, 'leave'))
    const onReturn = () => {
      clearTimeout(timer)
      timer = setTimeout(() => setState((current) => nextShareState(current, 'return')), RETURN_DELAY)
    }
    const onVisibilityChange = () => (document.hidden ? onLeave() : onReturn())
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('blur', onLeave)
    window.addEventListener('focus', onReturn)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('blur', onLeave)
      window.removeEventListener('focus', onReturn)
    }
  }, [])

  return {
    shown: state === 'shown',
    send: (event) => setState((current) => nextShareState(current, event)),
    reset: () => {
      clearShareAsked()
      setState('idle')
    },
  }
}

export function SharePrompt({ shown, onClose }: { shown: boolean; onClose: () => void }) {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null)

  async function copy() {
    // Emptied first, so that copying again is said again
    setResult(null)
    const copied = await copyText(SHARE_URL)
    setResult(copied ? 'copied' : 'failed')
    if (copied) trackEvent('share-link-copied')
  }

  return (
    // Hidden from view until it is time, not removed: a region that was not there is not read out
    <div className={shown ? 'flex items-center gap-2 pt-2' : 'sr-only'}>
      <p role="status" className="text-muted-foreground min-w-0 flex-1 text-sm break-words">
        {shown && result === null && 'Know someone who writes these?'}
        {shown && result === 'copied' && 'Link copied. Thanks for passing it on.'}
        {shown && result === 'failed' && `Could not copy. Select the link and copy it yourself: ${SHARE_URL}`}
      </p>
      {shown && (
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Copy link to Cold DM Builder"
            title="Copy a link to the home page, without your message or details"
            onClick={copy}
          >
            {result === 'copied' ? <Check /> : <Link />}
            Copy link
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Close" title="Close" onClick={onClose}>
            <X />
          </Button>
        </>
      )}
    </div>
  )
}
