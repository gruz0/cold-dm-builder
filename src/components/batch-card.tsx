import { Check, Copy, Shuffle, Users } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import type { FieldId } from '../content'
import { type BatchRow, MAX_RECIPIENTS } from '../lib/batch'
import { CONNECTION_REQUEST_LIMIT, countCharacters, type Message } from '../lib/builder'
import { focusField } from './setup-fields'
import { Button } from './ui/button'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'

export interface BatchNotice {
  // The person it is about, or null for the whole list
  rowId: string | null
  text: string
}

interface BatchCardProps {
  // As typed, one per line or separated by commas
  names: string
  rows: BatchRow[]
  messageOf: (row: BatchRow) => Message
  // How many of the messages differ in more than the name, the sign-off and the P.S.
  different: number
  isRequest: boolean
  // What to fill in before there is a whole message to make, or null when there is nothing
  missing: { note: string; field?: FieldId } | null
  notice: BatchNotice | null
  onNamesChange: (names: string) => void
  onMake: () => void
  onShuffle: (row: BatchRow) => void
  onCopy: (row: BatchRow) => void
}

// One message per name, each with other lines, so people who know each other do not get the same text
export function BatchCard({
  names,
  rows,
  messageOf,
  different,
  isRequest,
  missing,
  notice,
  onNamesChange,
  onMake,
  onShuffle,
  onCopy,
}: BatchCardProps) {
  // Changing the purpose replaces the page for a moment, so a list in progress comes back open
  const [open, setOpen] = useState(names.trim() !== '' || rows.length > 0)
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const copied = rows.filter((row) => row.copiedText !== null).length

  function make() {
    if (!names.trim()) field.current?.focus()
    onMake()
  }

  return (
    <details
      className="bg-card rounded-xl border p-4 shadow-sm"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer text-sm font-medium">Several people at once</summary>
      {open && (
        <div className="mt-4 space-y-6">
          <div className="space-y-2">
            <Label htmlFor={`${id}-names`}>First names</Label>
            <p id={`${id}-hint`} className="text-muted-foreground text-sm">
              One per line, or separated by commas, up to {MAX_RECIPIENTS}. Everyone gets a different mix of lines, with
              the purpose and details above. Parts you locked are the same for everyone. Names are never saved.
            </p>
            <Textarea
              ref={field}
              id={`${id}-names`}
              rows={5}
              value={names}
              placeholder={'Sarah\nOmar\nLena'}
              autoComplete="off"
              spellCheck={false}
              aria-describedby={`${id}-hint`}
              onChange={(event) => onNamesChange(event.target.value)}
            />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Button type="button" variant="outline" size="sm" disabled={missing !== null} onClick={make}>
                <Users />
                Make messages
              </Button>
              {copied > 0 && <p className="text-muted-foreground text-sm">People whose message you copied keep it.</p>}
            </div>
            {missing && (
              <p className="text-muted-foreground text-sm">
                {missing.field ? (
                  <button
                    type="button"
                    className="hover:text-foreground focus-visible:ring-ring cursor-pointer rounded text-left underline underline-offset-2 focus-visible:outline-hidden focus-visible:ring-[3px]"
                    onClick={() => missing.field && focusField(missing.field)}
                  >
                    {missing.note}
                  </button>
                ) : (
                  missing.note
                )}
              </p>
            )}
            <p role="status" className="text-muted-foreground text-sm">
              {notice?.rowId === null && notice.text}
            </p>
          </div>

          {rows.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm font-medium tabular-nums">
                {copied} of {rows.length} copied
              </p>
              {different < rows.length && (
                <p className="text-muted-foreground text-sm">
                  {rows.length} people, but only {different} different {different === 1 ? 'message' : 'messages'}, so
                  some get the same lines. Unlock a part or write more of your own lines, then make them again.
                </p>
              )}
              <ol className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {rows.map((row, index) => {
                  const message = messageOf(row)
                  const characters = countCharacters(message.text)
                  const over = isRequest ? characters - CONNECTION_REQUEST_LIMIT : 0
                  const isCopied = row.copiedText === message.text
                  // Two people can have the same name, so the number tells their buttons apart
                  const who = `message ${index + 1}, for ${row.name}`
                  return (
                    <li key={row.id} className="min-w-0 rounded-lg border p-3">
                      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                        <div className="min-w-0 text-sm">
                          <p className="font-medium break-words">
                            {index + 1}. {row.name}
                          </p>
                          <p className="text-muted-foreground tabular-nums">
                            {isRequest ? `${characters} / ${CONNECTION_REQUEST_LIMIT}` : `${characters} characters`}
                            {over > 0 && <span className="text-destructive font-medium"> · {over} over the limit</span>}
                            {row.copiedText !== null && !isCopied && ' · Changed since you copied it'}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            aria-label={`Shuffle ${who}`}
                            title="Pick other lines"
                            onClick={() => onShuffle(row)}
                          >
                            <Shuffle />
                          </Button>
                          {/* A fixed width, so "Copied" does not nudge the button beside it */}
                          <Button
                            type="button"
                            variant={isCopied ? 'outline' : 'default'}
                            size="sm"
                            className="min-w-24"
                            disabled={!message.complete}
                            aria-label={isCopied ? `Copied ${who}. Copy it again` : `Copy ${who}`}
                            onClick={() => onCopy(row)}
                          >
                            {isCopied ? <Check /> : <Copy />}
                            {isCopied ? 'Copied' : 'Copy'}
                          </Button>
                        </div>
                      </div>
                      <p className="bg-muted/40 mt-3 rounded-md p-3 text-sm leading-relaxed break-words whitespace-pre-wrap">
                        {message.text}
                      </p>
                      <p role="status" className="text-muted-foreground mt-3 text-sm empty:mt-0">
                        {notice?.rowId === row.id
                          ? notice.text
                          : over > 0
                            ? 'No mix of lines fits with this name. Shorten your details, or switch off or unlock a part.'
                            : null}
                      </p>
                    </li>
                  )
                })}
              </ol>
            </div>
          )}
        </div>
      )}
    </details>
  )
}
