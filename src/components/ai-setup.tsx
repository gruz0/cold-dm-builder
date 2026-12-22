import { Check, Copy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { copyText } from '../lib/clipboard'
import { Button } from './ui/button'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'

interface AiSetupProps {
  // Built on demand, so it always carries the current setup
  getPrompt: () => string
}

// Lines written by the user's own AI: copy a prompt there, and load the setup it gives back
export function AiSetup({ getPrompt }: AiSetupProps) {
  const [done, setDone] = useState<'copied' | 'copy-failed' | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    setDone((await copyText(getPrompt())) ? 'copied' : 'copy-failed')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setDone(null), 2500)
  }

  return (
    <section className="space-y-2" aria-labelledby="ai-setup">
      <h3 id="ai-setup" className="text-base font-semibold">
        Write your own lines with your AI
      </h3>
      <p id="ai-prompt-hint" className="text-muted-foreground max-w-md text-sm">
        Paste these instructions into your AI. It will ask about you and write a setup, which you load below. The prompt
        has your current setup, so your AI can keep it, and the built-in lines, so it doesn’t write them again. The
        recipient’s name is left out, and so are the details of an intro or a call. This app sends nothing to any AI:
        you choose where to paste it.
      </p>
      <Label htmlFor="ai-prompt" className="sr-only">
        Instructions for your AI
      </Label>
      <Textarea
        id="ai-prompt"
        readOnly
        rows={4}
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
    </section>
  )
}
