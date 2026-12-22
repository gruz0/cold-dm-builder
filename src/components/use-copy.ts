import { useEffect, useRef, useState } from 'react'
import { copyText } from '../lib/clipboard'

// Copies text and says how it went. `result` is for a status line and stays. `justCopied` is for the button, and goes
// back after a moment.
export function useCopy() {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null)
  const [justCopied, setJustCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy(text: string) {
    // Emptied first, so that copying again is said again
    setResult(null)
    const copied = await copyText(text)
    setResult(copied ? 'copied' : 'failed')
    setJustCopied(copied)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setJustCopied(false), 2000)
  }

  return { result, justCopied, copy }
}
