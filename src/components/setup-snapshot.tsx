import { Check, Copy, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { copyText } from '../lib/clipboard'
import { describeIssues, parseSnapshot } from '../lib/snapshot'
import type { LoadIssue } from '../lib/storage'
import { ConfirmPanel } from './confirm-panel'
import { Button } from './ui/button'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'

interface SetupSnapshotProps {
  // Built on demand, so it is always current when the panel is open
  getSnapshot: () => string
  // Says why the setup could not be loaded, or what it left out or loaded with a problem
  onLoad: (text: string) => LoadResult
}

export type LoadResult = { error: string } | { issues: LoadIssue[] }

export function SetupSnapshot({ getSnapshot, onLoad }: SetupSnapshotProps) {
  const [open, setOpen] = useState(false)
  const [pasted, setPasted] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [issues, setIssues] = useState<LoadIssue[]>([])
  const [reportCopied, setReportCopied] = useState(false)
  const [done, setDone] = useState<'copied' | 'loaded' | 'copy-failed' | null>(null)
  // Loading replaces what is saved, so it is asked once
  const [confirming, setConfirming] = useState(false)
  const loadButton = useRef<HTMLButtonElement>(null)
  const resultText = useRef<HTMLParagraphElement>(null)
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

  // A setup that cannot be loaded says so at once, before anything is asked
  function askToLoad() {
    const parsed = parseSnapshot(pasted)
    if ('error' in parsed) {
      setError(parsed.error)
      setIssues([])
      return
    }
    setConfirming(true)
  }

  function load() {
    setConfirming(false)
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
    // The button that was clicked is gone, so the keyboard goes to the result
    queueMicrotask(() => resultText.current?.focus())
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
            This is everything that decides what you see: your details, sign-off and P.S. lines, own lines and the
            current picks and locks, plus a short diagnosis of why each of your own lines is or isn’t used. The
            recipient’s name is left out. Nothing is sent anywhere: you choose where to paste it.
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
          </div>

          <div className="space-y-2">
            <Label htmlFor="snapshot-load">Load a setup</Label>
            <p id="snapshot-load-hint" className="text-muted-foreground text-sm">
              Loading replaces your details and choices, and all your own openers, context lines, asks, sign-off lines
              and P.S. lines. To keep them, copy this setup first.
            </p>
            <Textarea
              id="snapshot-load"
              rows={4}
              value={pasted}
              placeholder='{ "app": "cold-dm-builder", … }'
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'snapshot-load-error snapshot-load-hint' : 'snapshot-load-hint'}
              className="font-mono md:text-xs"
              onChange={(event) => {
                setPasted(event.target.value)
                setError(null)
                setIssues([])
                setConfirming(false)
              }}
            />
            {confirming ? (
              <ConfirmPanel
                question="Replace everything saved here with this setup? This can’t be undone."
                confirmLabel="Replace my setup"
                cancelLabel="Keep my setup"
                onConfirm={load}
                onCancel={() => {
                  setConfirming(false)
                  queueMicrotask(() => loadButton.current?.focus())
                }}
              />
            ) : (
              <Button
                ref={loadButton}
                type="button"
                variant="outline"
                size="sm"
                disabled={!pasted.trim()}
                onClick={askToLoad}
              >
                <Upload />
                Load setup
              </Button>
            )}
            {error && (
              <p id="snapshot-load-error" role="alert" className="text-destructive text-sm">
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

          <p ref={resultText} tabIndex={-1} role="status" className="text-muted-foreground text-sm outline-none">
            {done === 'loaded' && 'Setup loaded.'}
            {done === 'copy-failed' && 'Could not copy. Select the text above and copy it yourself.'}
          </p>
        </div>
      )}
    </details>
  )
}
