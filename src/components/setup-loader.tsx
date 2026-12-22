import { Check, Copy, Upload } from 'lucide-react'
import { type ReactNode, useId, useRef, useState } from 'react'
import { copyText } from '../lib/clipboard'
import { describeIssues, parseSnapshot } from '../lib/snapshot'
import type { LoadIssue } from '../lib/storage'
import { ConfirmPanel } from './confirm-panel'
import { Button } from './ui/button'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'

export type LoadResult = { error: string } | { issues: LoadIssue[] }

interface SetupLoaderProps {
  label: string
  // What loading will replace, said before it happens
  hint: ReactNode
  // Says why the setup could not be loaded, or what it left out or loaded with a problem
  onLoad: (text: string) => LoadResult
}

// The box a setup is pasted into, with what came of loading it
export function SetupLoader({ label, hint, onLoad }: SetupLoaderProps) {
  const id = useId()
  const [pasted, setPasted] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [issues, setIssues] = useState<LoadIssue[]>([])
  const [reportCopied, setReportCopied] = useState(false)
  const [loaded, setLoaded] = useState(false)
  // Loading replaces what is saved, so it is asked once
  const [confirming, setConfirming] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const loadButton = useRef<HTMLButtonElement>(null)
  const resultText = useRef<HTMLParagraphElement>(null)

  // The keyboard goes to what has to be changed
  function reject(problem: string) {
    setError(problem)
    setIssues([])
    field.current?.focus()
  }

  // A setup that cannot be loaded says so at once, before anything is asked
  function askToLoad() {
    const parsed = parseSnapshot(pasted)
    if ('error' in parsed) {
      reject(parsed.error)
      return
    }
    setConfirming(true)
  }

  function load() {
    setConfirming(false)
    const result = onLoad(pasted)
    setReportCopied(false)
    if ('error' in result) {
      reject(result.error)
      return
    }
    setError(null)
    setIssues(result.issues)
    setPasted('')
    setLoaded(true)
    // The button that was clicked is gone, so the keyboard goes to the result
    queueMicrotask(() => resultText.current?.focus())
  }

  async function copyReport() {
    setReportCopied(await copyText(describeIssues(issues)))
  }

  const skipped = issues.some((issue) => issue.skipped)

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <p id={`${id}-hint`} className="text-muted-foreground max-w-md text-sm">
        {hint}
      </p>
      <Textarea
        ref={field}
        id={id}
        rows={4}
        value={pasted}
        placeholder='{ "app": "cold-dm-builder", … }'
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error ${id}-hint` : `${id}-hint`}
        className="font-mono md:text-xs"
        onChange={(event) => {
          setPasted(event.target.value)
          setError(null)
          setIssues([])
          setLoaded(false)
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
        <p id={`${id}-error`} role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      {/* Always there, so that a screen reader hears the report arrive */}
      <div role="status" className={issues.length > 0 ? 'border-destructive space-y-3 border p-3 text-sm' : 'sr-only'}>
        {issues.length > 0 && (
          <>
            <p className="font-medium">
              Loaded, but {skipped ? 'some lines were left out' : 'something has a problem'}
            </p>
            {[true, false].map((left) => {
              const group = issues.filter((issue) => issue.skipped === left)
              if (group.length === 0) return null
              return (
                <div key={String(left)} className="space-y-1">
                  <p className="text-muted-foreground">{left ? 'Left out:' : 'Loaded, but with a problem:'}</p>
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
          </>
        )}
      </div>
      <p ref={resultText} tabIndex={-1} role="status" className="text-muted-foreground text-sm outline-none">
        {loaded && 'Setup loaded.'}
      </p>
    </div>
  )
}
