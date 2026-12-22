import { Check, Copy, FolderOpen, Upload } from 'lucide-react'
import { type ChangeEvent, type ReactNode, useId, useRef, useState } from 'react'
import { describeIssues, parseSnapshot, type SetupSource } from '../lib/snapshot'
import type { LoadIssue } from '../lib/storage'
import { ConfirmPanel } from './confirm-panel'
import { CopyStatus } from './copy-status'
import { Button } from './ui/button'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'
import { useCopy } from './use-copy'

// `added` is how many copied messages came with it that were not here yet
export type LoadResult = { error: string } | { issues: LoadIssue[]; added: number }

// Something that can be loaded, waiting for a yes
interface Pending {
  text: string
  source: SetupSource
  question: string
}

// A setup with 500 copied messages is well under 1 MB. Anything this big was chosen by mistake, and reading it could
// freeze the page.
const MAX_FILE_BYTES = 5_000_000

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

function CopyReport({ issues }: { issues: LoadIssue[] }) {
  const { result, justCopied, copy } = useCopy()

  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" size="sm" onClick={() => copy(describeIssues(issues))}>
        {justCopied ? <Check /> : <Copy />}
        {justCopied ? 'Copied' : 'Copy this report'}
      </Button>
      <CopyStatus
        result={result}
        copied="Report copied."
        failed="Could not copy. Select the report and copy it yourself."
      />
    </div>
  )
}

interface SetupLoaderProps {
  label: string
  // What loading will replace, said before it happens
  hint: ReactNode
  // Says why the setup could not be loaded, or what it left out or loaded with a problem
  onLoad: (text: string, source: SetupSource) => LoadResult
}

// The box a setup is pasted into, and the button to choose one from a file, with what came of loading it
export function SetupLoader({ label, hint, onLoad }: SetupLoaderProps) {
  const id = useId()
  const [pasted, setPasted] = useState('')
  const [error, setError] = useState<{ text: string; source: SetupSource } | null>(null)
  const [issues, setIssues] = useState<LoadIssue[]>([])
  const [loaded, setLoaded] = useState<{ added: number } | null>(null)
  // Loading replaces what is saved, so it is asked once
  const [pending, setPending] = useState<Pending | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const loadButton = useRef<HTMLButtonElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const fileButton = useRef<HTMLButtonElement>(null)
  const resultText = useRef<HTMLParagraphElement>(null)

  function forgetResult() {
    setError(null)
    setIssues([])
    setLoaded(null)
    setPending(null)
  }

  // The keyboard goes to what has to be changed
  function reject(problem: string, source: SetupSource) {
    forgetResult()
    setError({ text: problem, source })
    ;(source === 'file' ? fileButton : field).current?.focus()
  }

  // A setup that cannot be loaded says so at once, before anything is asked
  function askToLoad(text: string, source: SetupSource, name = '') {
    const parsed = parseSnapshot(text, source)
    if ('error' in parsed) {
      reject(parsed.error, source)
      return
    }
    const messages = parsed.copiedMessages.length
    const question = [
      `Replace your details, choices and lines with ${source === 'file' ? `the setup in “${name}”` : 'this setup'}? This can’t be undone.`,
      messages > 0 && `It also has ${plural(messages, 'copied message')}, and any that aren’t here yet will be added.`,
    ]
    forgetResult()
    setPending({ text, source, question: question.filter(Boolean).join(' ') })
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    if (file.size > MAX_FILE_BYTES) reject('That file is too big to be a setup. Choose another one.', 'file')
    else {
      const text = await file.text().catch(() => null)
      if (text === null) reject('Could not read that file. Choose it again.', 'file')
      else askToLoad(text, 'file', file.name)
    }
    // Otherwise choosing the same file again, after a change to it, does nothing
    input.value = ''
  }

  function load({ text, source }: Pending) {
    const result = onLoad(text, source)
    if ('error' in result) {
      reject(result.error, source)
      return
    }
    forgetResult()
    setIssues(result.issues)
    if (source === 'paste') setPasted('')
    setLoaded({ added: result.added })
    // The button that was clicked is gone, so the keyboard goes to the result
    queueMicrotask(() => resultText.current?.focus())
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
        aria-invalid={error?.source === 'paste' ? true : undefined}
        aria-describedby={error?.source === 'paste' ? `${id}-error ${id}-hint` : `${id}-hint`}
        className="font-mono md:text-xs"
        onChange={(event) => {
          setPasted(event.target.value)
          forgetResult()
        }}
      />
      <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={chooseFile} />
      {pending ? (
        <ConfirmPanel
          question={pending.question}
          confirmLabel="Replace my setup"
          cancelLabel="Keep my setup"
          onConfirm={() => load(pending)}
          onCancel={() => {
            const button = pending.source === 'file' ? fileButton : loadButton
            setPending(null)
            queueMicrotask(() => button.current?.focus())
          }}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            ref={loadButton}
            type="button"
            variant="outline"
            size="sm"
            disabled={!pasted.trim()}
            onClick={() => askToLoad(pasted, 'paste')}
          >
            <Upload />
            Load setup
          </Button>
          <Button
            ref={fileButton}
            type="button"
            variant="outline"
            size="sm"
            aria-describedby={error?.source === 'file' ? `${id}-error ${id}-hint` : `${id}-hint`}
            onClick={() => fileInput.current?.click()}
          >
            <FolderOpen />
            Choose a file
          </Button>
        </div>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-destructive text-sm">
          {error.text}
        </p>
      )}
      {/* Above the report, so the keyboard does not land past it */}
      <p ref={resultText} tabIndex={-1} role="status" className="text-muted-foreground text-sm outline-none">
        {loaded &&
          (loaded.added > 0 ? `Setup loaded, with ${plural(loaded.added, 'copied message')} added.` : 'Setup loaded.')}
      </p>
      <div className={issues.length > 0 ? 'border-destructive space-y-3 border p-3 text-sm' : 'sr-only'}>
        {/* Always there, so that a screen reader hears the report arrive. The button is outside it, or using it would read
            the whole report again. */}
        <div role="status" className="space-y-3">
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
                        <li key={`${issue.what}-${issue.why}`} className="wrap-anywhere">
                          <span className="font-medium">{issue.what}</span>: {issue.why}.
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
            </>
          )}
        </div>
        {issues.length > 0 && <CopyReport issues={issues} />}
      </div>
    </div>
  )
}
