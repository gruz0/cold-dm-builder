import { Check, Copy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { copyText } from '../lib/clipboard'
import { type LoadResult, SetupLoader } from './setup-loader'
import { Button } from './ui/button'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'

interface SetupSnapshotProps {
  // Built on demand, so it is always current when the panel is open
  getSnapshot: () => string
  onLoad: (text: string) => LoadResult
}

const SECTION_ID = 'copy-setup'

// Opens the section below and takes the keyboard there, from the places that say to keep a copy first
export function SetupLink() {
  return (
    <button
      type="button"
      className="text-foreground focus-visible:ring-ring cursor-pointer text-left underline underline-offset-2 focus-visible:outline-hidden focus-visible:ring-[3px]"
      onClick={() => {
        const section = document.getElementById(SECTION_ID)
        if (!(section instanceof HTMLDetailsElement)) return
        section.open = true
        section.querySelector('summary')?.focus()
      }}
    >
      Copy or load this setup
    </button>
  )
}

export function SetupSnapshot({ getSnapshot, onLoad }: SetupSnapshotProps) {
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState<'copied' | 'copy-failed' | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    setDone((await copyText(getSnapshot())) ? 'copied' : 'copy-failed')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setDone(null), 2500)
  }

  return (
    <details id={SECTION_ID} className="rule-top py-4" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="label-caps cursor-pointer">Reporting a problem? Copy or load this setup</summary>
      {open && (
        <div className="mt-4 space-y-4">
          <p className="text-muted-foreground max-w-md text-sm">
            This is everything that decides what you see: your details, sign-off and P.S. lines, own lines, the lines
            you hid and the current picks and locks, plus a short diagnosis of why each of your own lines is or isn’t
            used. The recipient’s name is left out, and so are the details of an intro or a call. Nothing is sent
            anywhere: you choose where to paste it.
          </p>

          <div className="space-y-2">
            <Label htmlFor="snapshot-current">This setup</Label>
            <Textarea
              id="snapshot-current"
              readOnly
              rows={10}
              value={getSnapshot()}
              className="font-mono md:text-xs"
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button type="button" variant="outline" size="sm" onClick={copy}>
              {done === 'copied' ? <Check /> : <Copy />}
              {done === 'copied' ? 'Copied' : 'Copy setup'}
            </Button>
            <p role="status" className="text-muted-foreground text-sm">
              {done === 'copy-failed' && 'Could not copy. Select the text above and copy it yourself.'}
            </p>
          </div>

          <SetupLoader
            label="Load a setup"
            hint="Loading replaces your details and choices, and all your own openers, context lines, asks, sign-off lines, P.S. lines and hidden lines. To keep them, copy this setup first."
            onLoad={onLoad}
          />
        </div>
      )}
    </details>
  )
}
