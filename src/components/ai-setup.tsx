import { Check, Copy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { copyText } from '../lib/clipboard'
import { type LoadResult, SetupLoader } from './setup-loader'
import { Button } from './ui/button'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'

interface AiSetupProps {
  // Built on demand, so it always carries the current setup
  getPrompt: () => string
  onLoad: (text: string) => LoadResult
}

// Lines written by the user's own AI: copy a prompt there, paste its answer back here
export function AiSetup({ getPrompt, onLoad }: AiSetupProps) {
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState<'copied' | 'copy-failed' | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    setDone((await copyText(getPrompt())) ? 'copied' : 'copy-failed')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setDone(null), 2500)
  }

  return (
    <details
      className="bg-card rounded-xl border p-4 shadow-sm"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer text-sm font-medium">Write your own lines with your AI</summary>
      {open && (
        <div className="mt-4 space-y-6">
          <div className="space-y-2">
            <Label htmlFor="ai-prompt">1. Paste these instructions into your AI</Label>
            <p id="ai-prompt-hint" className="text-muted-foreground text-sm">
              It will ask about you and write your setup. The prompt includes your current one: your details, sign-off
              and P.S. lines and own lines, so your AI can keep them. It also lists the app’s built-in lines, so your AI
              doesn’t write them again. The recipient’s name is left out, and so is anyone you want to be introduced to.
              This app sends nothing to any AI: you choose where to paste it.
            </p>
            <Textarea
              id="ai-prompt"
              readOnly
              rows={8}
              value={getPrompt()}
              aria-describedby="ai-prompt-hint"
              className="font-mono md:text-xs"
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button type="button" variant="outline" size="sm" onClick={copy}>
              {done === 'copied' ? <Check /> : <Copy />}
              {done === 'copied' ? 'Copied' : 'Copy prompt'}
            </Button>
            <p role="status" className="text-muted-foreground text-sm">
              {done === 'copy-failed' && 'Could not copy. Select the text above and copy it yourself.'}
            </p>
          </div>

          <SetupLoader
            label="2. Paste back the setup it gives you"
            hint="Loading replaces what is saved here, so anything your AI left out is gone. To keep a way back, copy your setup first, under “Reporting a problem?”."
            onLoad={onLoad}
          />
        </div>
      )}
    </details>
  )
}
