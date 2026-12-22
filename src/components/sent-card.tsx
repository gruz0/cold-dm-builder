import { Check, MessageSquareReply, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { FORMATS, PURPOSES, RELATIONSHIPS } from '../content'
import { restoreLine } from '../lib/lines'
import { localDate, MAX_SENT, recordSent, type SentMessage, sentText, setReplied } from '../lib/sent'
import { isSentChange, loadSent, saveSent } from '../lib/storage'
import { cn } from '../lib/utils'
import { Button } from './ui/button'

type Update = (change: (messages: SentMessage[]) => SentMessage[]) => void

// The copied messages, saved as they change. Links from a spreadsheet open a tab for each person, so every change
// starts from what is saved now, and not from what this tab knew when it opened.
export function useSent(newId: () => string) {
  const [messages, setMessages] = useState<SentMessage[]>(() => loadSent() ?? [])
  const latest = useRef(messages)
  // Which message is which person's, for this visit only
  const ids = useRef(new Map<string, string>())

  const show = (next: SentMessage[]) => {
    latest.current = next
    setMessages(next)
  }

  const update: Update = (change) => {
    // Nothing is saved when storage is blocked, and then this tab is all there is
    const next = change(loadSent() ?? latest.current)
    saveSent(next)
    show(next)
  }

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (!isSentChange(event)) return
      latest.current = loadSent() ?? []
      setMessages(latest.current)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Copying again for the same person is still one message. Without a name there is no telling who it is for, so there
  // only the same lines count as the same message.
  function record(who: string, named: boolean, message: Omit<SentMessage, 'id' | 'date' | 'replied'>) {
    const { purposeId, relationship, format, lines } = message
    const key = JSON.stringify([who, purposeId, relationship, format, named ? null : lines])
    const id = ids.current.get(key) ?? newId()
    ids.current.set(key, id)
    update((list) => recordSent(list, { ...message, id, date: localDate(new Date()), replied: false }))
  }

  return { messages, update, record }
}

const SHOWN_AT_FIRST = 20

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

function dateLabel(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return DATE.format(new Date(year, month - 1, day))
}

function about({ date, purposeId, relationship, format }: SentMessage): string {
  const purpose = PURPOSES.find((candidate) => candidate.id === purposeId)
  const formatLabel = FORMATS.find((candidate) => candidate.value === format)?.label
  // A purpose for one relationship never asked
  const talked = purpose?.relationship ? null : RELATIONSHIPS.find(({ value }) => value === relationship)?.label
  return [dateLabel(date), purpose?.label, talked, formatLabel].filter(Boolean).join(' · ')
}

// The messages that were copied, newest first, to mark the ones that got a reply
export function SentCard({ messages, onUpdate }: { messages: SentMessage[]; onUpdate: Update }) {
  const [all, setAll] = useState(false)
  // The last one removed here, and the one after it, so it can be put back
  const [removed, setRemoved] = useState<{ message: SentMessage; beforeId: string | null } | null>(null)
  const undoButton = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const newest = [...messages].reverse()
  const shown = all ? newest : newest.slice(0, SHOWN_AT_FIRST)
  const replies = messages.filter((message) => message.replied).length
  const undoable = removed && !messages.some(({ id }) => id === removed.message.id) ? removed : null

  function remove(message: SentMessage) {
    const index = messages.indexOf(message)
    setRemoved({ message, beforeId: messages[index + 1]?.id ?? null })
    onUpdate((current) => current.filter(({ id }) => id !== message.id))
    // The button that was clicked went with its message
    setTimeout(() => undoButton.current?.focus())
  }

  function undo() {
    if (!undoable) return
    const { message, beforeId } = undoable
    onUpdate((current) => restoreLine(current, message, beforeId))
    setRemoved(null)
    setTimeout(() => document.getElementById(`sent-${message.id}`)?.focus())
  }

  function showAll() {
    setAll(true)
    // The button is gone, so the keyboard goes to the first message it brought
    setTimeout(() => list.current?.children[SHOWN_AT_FIRST]?.querySelector('button')?.focus())
  }

  return (
    <details className="rule-top">
      <summary className="label-caps cursor-pointer py-4">
        <h2 className="inline">Copied messages</h2>
      </summary>
      <div className="space-y-4 pb-4">
        <p className="text-muted-foreground max-w-md text-sm">
          Mark the ones that got a reply. “Choose” then shows how often you copied each line and how many replies it
          got. Saved in this browser: the date, your choices and the lines as they are written. Names and details that
          were filled in are not, so they show as “…”. The last {MAX_SENT} messages are kept.
        </p>
        {messages.length > 0 ? (
          <p className="text-sm font-medium tabular-nums">
            Copied {messages.length}, replies {replies}
          </p>
        ) : (
          <p className="text-sm">Nothing yet. A message shows up here when you copy it.</p>
        )}
        <div className={cn(undoable ? 'flex flex-wrap items-center gap-x-3 gap-y-1' : 'sr-only')}>
          <p role="status" className="text-muted-foreground min-w-0 text-sm break-words">
            {undoable ? `Removed: “${sentText(undoable.message)}”` : null}
          </p>
          {undoable && (
            <Button ref={undoButton} type="button" variant="outline" size="sm" onClick={undo}>
              Undo
            </Button>
          )}
        </div>
        {shown.length > 0 && (
          <ol ref={list} className="space-y-3">
            {shown.map((message) => {
              const text = sentText(message)
              return (
                <li key={message.id} className="bg-card min-w-0 space-y-2 border p-3">
                  <p className="text-muted-foreground text-sm">{about(message)}</p>
                  <p className="font-typed max-w-2xl leading-relaxed break-words">{text}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button
                      id={`sent-${message.id}`}
                      type="button"
                      variant={message.replied ? 'on' : 'outline'}
                      size="sm"
                      aria-pressed={message.replied}
                      aria-label={`Got a reply: “${text}”`}
                      onClick={() => onUpdate((current) => setReplied(current, message.id, !message.replied))}
                    >
                      {message.replied ? <Check /> : <MessageSquareReply />}
                      Got a reply
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove “${text}”`}
                      title="For a message you didn’t send"
                      onClick={() => remove(message)}
                    >
                      <Trash2 />
                      Remove
                    </Button>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
        {shown.length < newest.length && (
          <Button type="button" variant="outline" size="sm" onClick={showAll}>
            Show all {newest.length}
          </Button>
        )}
      </div>
    </details>
  )
}
