import { Check, Copy, Download } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CopyStatus } from './copy-status'
import { Button } from './ui/button'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'
import { useCopy } from './use-copy'

interface SetupSnapshotProps {
  // Built on demand, so it is always current when the panel is open
  getSnapshot: () => string
  // Returns the name of the file
  onSaveFile: () => string
}

// The setup as a file, to keep, and as text, to send with a bug report
export function SetupSnapshot({ getSnapshot, onSaveFile }: SetupSnapshotProps) {
  const { result, justCopied, copy } = useCopy()
  const [file, setFile] = useState<{ name: string; said: boolean } | null>(null)
  const fileNote =
    file &&
    `Look for “${file.name}” in your downloads. If it isn’t there, use “Copy setup”, which leaves out your copied messages.`
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  function save() {
    const name = onSaveFile()
    // Emptied for a moment, so that saving again is said again
    setFile({ name, said: false })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setFile({ name, said: true }), 100)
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
      <Button type="button" variant="outline" size="sm" aria-describedby="file-hint" onClick={save}>
        <Download />
        Save as a file
      </Button>
      {/* The app cannot see whether it was saved */}
      <p role="status" className={file ? 'text-muted-foreground max-w-md text-sm break-words' : 'sr-only'}>
        {file?.said ? (
          fileNote
        ) : (
          // Keeps its place, so nothing below it moves
          <span aria-hidden="true" className="invisible">
            {fileNote}
          </span>
        )}
      </p>
      <p id="snapshot-hint" className="text-muted-foreground max-w-md pt-4 text-sm">
        Or copy the same as text, without your copied messages. Reporting a problem? Include this text. It also says why
        each of your own lines is or isn’t used. Nothing is sent anywhere: you choose where to paste it.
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
      <Button type="button" variant="outline" size="sm" onClick={() => copy(getSnapshot())}>
        {justCopied ? <Check /> : <Copy />}
        {justCopied ? 'Copied' : 'Copy setup'}
      </Button>
      <CopyStatus
        result={result}
        copied="Setup copied."
        failed="Could not copy. Select the text above and copy it yourself."
      />
    </section>
  )
}
