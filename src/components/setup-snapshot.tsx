import { Check, Copy, Download } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { copyText } from '../lib/clipboard'
import { Button } from './ui/button'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'

interface SetupSnapshotProps {
  // Built on demand, so it is always current when the panel is open
  getSnapshot: () => string
  // Returns the name of the file
  onSaveFile: () => string
}

// The setup as a file, to keep, and as text, to send with a bug report
export function SetupSnapshot({ getSnapshot, onSaveFile }: SetupSnapshotProps) {
  const [done, setDone] = useState<'copied' | 'copy-failed' | null>(null)
  const [file, setFile] = useState<string | null>(null)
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
      <p id="file-hint" className="text-muted-foreground max-w-md text-sm">
        The file has your details, choices and lines, and your copied messages with the replies you marked. Load it
        below to get them back, here or in another browser. The recipient’s name is left out, and so are the details of
        an intro or a call.
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-describedby="file-hint"
        onClick={() => setFile(onSaveFile())}
      >
        <Download />
        Save as a file
      </Button>
      {/* The app cannot see whether it was saved */}
      <p role="status" className={file ? 'text-muted-foreground max-w-md text-sm break-words' : 'sr-only'}>
        {file && `Look for “${file}” in your downloads. If it isn’t there, use “Copy setup” instead.`}
      </p>
      <p id="snapshot-hint" className="text-muted-foreground max-w-md pt-4 text-sm">
        Or copy it as text. Reporting a problem? Send this with it: it also says why each of your own lines is or isn’t
        used. Your copied messages are left out too. Nothing is sent anywhere: you choose where to paste it.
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
