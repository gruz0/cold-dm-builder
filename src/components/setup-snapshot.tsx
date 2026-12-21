import { Check, Copy, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { copyText } from '../lib/clipboard'
import { describeIssues } from '../lib/snapshot'
import type { LoadIssue } from '../lib/storage'
import { Button } from './ui/button'
import { Label } from './ui/label'

interface SetupSnapshotProps {
  // Built on demand, so it is always current when the panel is open
  getSnapshot: () => string
  // Says why the setup could not be loaded, or what it left out or loaded with a problem
  onLoad: (text: string) => LoadResult
}

export type LoadResult = { error: string } | { issues: LoadIssue[] }

const textareaClass =
  'border-input bg-background focus-visible:border-ring focus-visible:ring-ring w-full rounded-md border p-3 font-mono text-xs shadow-xs outline-none focus-visible:ring-[3px] dark:bg-input/30'

export function SetupSnapshot({ getSnapshot, onLoad }: SetupSnapshotProps) {
  const [open, setOpen] = useState(false)
  const [pasted, setPasted] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [issues, setIssues] = useState<LoadIssue[]>([])
  const [reportCopied, setReportCopied] = useState(false)
  const [done, setDone] = useState<'copied' | 'loaded' | 'copy-failed' | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  function flash(next: 'copied' | 'loaded' | 'copy-failed') {
    setDone(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setDone(null), 2500)
  }

  async function copy() {
    flash((await copyText(getSnapshot())) ? 'copied' : 'copy-failed')
  }

  function load() {
    const result = onLoad(pasted)
    setReportCopied(false)
    if ('error' in result) {
      setError(result.error)
      setIssues([])
      return
    }
    setError(null)
    setIssues(result.issues)
    setPasted('')
    flash('loaded')
  }

  async function copyReport() {
    setReportCopied(await copyText(describeIssues(issues)))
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
            This is everything that decides what you see: your details, P.S. lines, own lines and the current picks and
            locks, plus a short diagnosis of why each of your own lines is or isn’t used. The recipient’s name is left
            out. Nothing is sent anywhere: you choose where to paste it.
          </p>

          <div className="space-y-2">
            <Label htmlFor="snapshot-current">This setup</Label>
            <textarea
              id="snapshot-current"
              readOnly
              rows={10}
              value={getSnapshot()}
              className={textareaClass}
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button type="button" variant="outline" size="sm" onClick={copy}>
              {done === 'copied' ? <Check /> : <Copy />}
              {done === 'copied' ? 'Copied' : 'Copy setup'}
            </Button>
          </div>

          <div className="space-y-2">
            <Label htmlFor="snapshot-load">Load a setup</Label>
            <textarea
              id="snapshot-load"
              rows={4}
              value={pasted}
              placeholder="Paste a setup here. It replaces your details, P.S. lines and own lines."
              aria-invalid={error ? true : undefined}
              className={textareaClass}
              onChange={(event) => {
                setPasted(event.target.value)
                setError(null)
                setIssues([])
              }}
            />
            <Button type="button" variant="outline" size="sm" disabled={!pasted.trim()} onClick={load}>
              <Upload />
              Load setup
            </Button>
            {error && (
              <p role="alert" className="text-destructive text-sm">
                {error}
              </p>
            )}
            {issues.length > 0 && (
              <div role="status" className="border-destructive/40 space-y-3 rounded-lg border p-3 text-sm">
                <p className="font-medium">
                  Loaded, but{' '}
                  {issues.filter((issue) => issue.skipped).length > 0
                    ? 'some lines were left out'
                    : 'some lines have a problem'}
                </p>
                {[true, false].map((skipped) => {
                  const group = issues.filter((issue) => issue.skipped === skipped)
                  if (group.length === 0) return null
                  return (
                    <div key={String(skipped)} className="space-y-1">
                      <p className="text-muted-foreground">{skipped ? 'Left out:' : 'Loaded, but with a problem:'}</p>
                      <ul className="list-disc space-y-1 pl-5">
                        {group.map((issue) => (
                          <li key={`${issue.what}-${issue.why}`}>
                            <span className="font-medium">{issue.what}</span>: {issue.why}.
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
                })}
                <Button type="button" variant="outline" size="sm" onClick={copyReport}>
                  {reportCopied ? <Check /> : <Copy />}
                  {reportCopied ? 'Copied' : 'Copy this report'}
                </Button>
              </div>
            )}
          </div>

          <p role="status" className="text-muted-foreground text-sm">
            {done === 'loaded' && 'Setup loaded.'}
            {done === 'copy-failed' && 'Could not copy. Select the text above and copy it yourself.'}
          </p>
        </div>
      )}
    </details>
  )
}
