import { Check, Copy, Mail, SquareArrowOutUpRight, X } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { copyText } from '../lib/clipboard'
import { SUGGEST_EMAIL, SUGGEST_FORM_URL, SUGGEST_MAILTO } from '../lib/suggest'
import { Button } from './ui/button'

// Wraps for someone with large text on a narrow screen
const WIDE_BUTTON = 'h-auto min-h-9 w-full whitespace-normal'

function SuggestDialog({ onClose }: { onClose: () => void }) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const [result, setResult] = useState<'copied' | 'failed' | null>(null)
  const [justCopied, setJustCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // The browser keeps the keyboard inside, closes it on Escape and gives the keyboard back to the link
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    // Emptied first, so that copying again is said again
    setResult(null)
    const copied = await copyText(SUGGEST_EMAIL)
    setResult(copied ? 'copied' : 'failed')
    setJustCopied(copied)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setJustCopied(false), 2000)
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onClose={onClose}
      // A click beside it closes it too, but not a drag that started inside, such as selecting the address
      closedby="any"
      className="bg-background text-foreground m-auto w-[calc(100%-2rem)] max-w-md overscroll-contain border backdrop:bg-black/60"
    >
      <div className="space-y-5 p-5">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-1">
            <h2 id={`${id}-title`} className="label-caps pt-1.5">
              Suggest a line
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Close"
              title="Close"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </Button>
          </div>
          <p id={`${id}-text`} className="text-sm">
            Send a line you wrote, and others may get to use it in their messages.
          </p>
        </div>

        <div className="space-y-2">
          <Button asChild className={WIDE_BUTTON}>
            <a href={SUGGEST_MAILTO}>
              <Mail />
              Send by email
            </a>
          </Button>
          <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <p className="min-w-0">
              No mail app? Write to{' '}
              <span className="text-foreground inline-block max-w-full break-words select-all">{SUGGEST_EMAIL}</span>
            </p>
            <Button type="button" variant="outline" size="sm" aria-label="Copy the email address" onClick={copy}>
              {justCopied ? <Check /> : <Copy />}
              Copy
            </Button>
          </div>
          {/* The email has the questions in it, but someone who only takes the address does not see them */}
          <p className="text-muted-foreground text-sm">
            Say what the line is for, that you wrote it without AI, and that it can be published under the MIT License.
          </p>
          {/* Hidden from view while empty, not removed: a region that was not there is not read out */}
          <p role="status" className={result === 'failed' ? 'text-sm' : 'sr-only'}>
            {result === 'copied' && 'Address copied.'}
            {result === 'failed' && 'Could not copy. Select the address and copy it yourself.'}
          </p>
        </div>

        <div className="space-y-2">
          <Button asChild variant="outline" className={WIDE_BUTTON}>
            <a href={SUGGEST_FORM_URL} target="_blank" rel="noreferrer" aria-describedby={`${id}-github`}>
              <SquareArrowOutUpRight />
              Open a form on GitHub
            </a>
          </Button>
          <p id={`${id}-github`} className="text-muted-foreground text-sm">
            Opens in a new tab. You need a GitHub account, and what you send there is public.
          </p>
        </div>
      </div>
    </dialog>
  )
}

export function SuggestLink() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="text-foreground focus-visible:ring-ring cursor-pointer underline underline-offset-2 focus-visible:outline-hidden focus-visible:ring-[3px]"
      >
        Suggest a line
      </button>
      {/* Not inside the paragraph the link is in, where a dialog is not allowed */}
      {open && createPortal(<SuggestDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

// The link with a reason to use it. Also written into the HTML at build time, where the dialog is never open.
export function SuggestNote({ children }: { children: ReactNode }) {
  return (
    <p className="text-muted-foreground text-sm">
      {children} <SuggestLink />
    </p>
  )
}
