import { Check, Copy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { copyText } from '../lib/clipboard'
import { Button } from './ui/button'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'

interface SetupSnapshotProps {
  // Built on demand, so it is always current when the panel is open
  getSnapshot: () => string
}

// The setup as text: to keep, or to send with a bug report
export function SetupSnapshot({ getSnapshot }: SetupSnapshotProps) {
  const [done, setDone] = useState<'copied' | 'copy-failed' | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    setDone((await copyText(getSnapshot())) ? 'copied' : 'copy-failed')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setDone(null), 2500)
  }

  return (
    <section className="space-y-2" aria-labelledby="copy-setup">
      <h3 id="copy-setup" className="text-base font-semibold">
        Keep a copy
      </h3>
      <p id="snapshot-hint" className="text-muted-foreground max-w-md text-sm">
        Your details, choices and lines, and why each of your own lines is or isn’t used. Reporting a problem? Send this
        with it. The recipient’s name is left out, and so are the details of an intro or a call. Nothing is sent
        anywhere: you choose where to paste it.
      </p>
      <Label htmlFor="snapshot-current" className="sr-only">
        This setup
      </Label>
      <Textarea
        id="snapshot-current"
        readOnly
        rows={4}
        value={getSnapshot()}
        aria-describedby="snapshot-hint"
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
    </section>
  )
}
