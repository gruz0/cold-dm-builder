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
    <details
      className="bg-card rounded-xl border p-4 shadow-sm"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer text-sm font-medium">Reporting a problem? Copy or load this setup</summary>
      {open && (
        <div className="mt-4 space-y-4">
          <p className="text-muted-foreground text-sm">
            This is everything that decides what you see: your details, sign-off and P.S. lines, own lines and the
            current picks and locks, plus a short diagnosis of why each of your own lines is or isn’t used. The
            recipient’s name is left out, and so is anyone you want to be introduced to. Nothing is sent anywhere: you
            choose where to paste it.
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
            hint="Loading replaces your details and choices, and all your own openers, context lines, asks, sign-off lines and P.S. lines. To keep them, copy this setup first."
            onLoad={onLoad}
          />
        </div>
      )}
    </details>
  )
}
