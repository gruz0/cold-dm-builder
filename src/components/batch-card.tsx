import { Check, Copy, Shuffle, Users } from 'lucide-react'
import { Fragment, useId, useRef, useState } from 'react'
import type { FieldId } from '../content'
import { type BatchRow, greetingChoices, MAX_RECIPIENTS, repeatedNames } from '../lib/batch'
import { countCharacters, FIT_ADVICE, type Message } from '../lib/builder'
import { cn } from '../lib/utils'
import { focusField } from './setup-fields'
import { Button } from './ui/button'
import { Label } from './ui/label'
import { SegmentedControl } from './ui/segmented-control'
import { Textarea } from './ui/textarea'

export interface BatchNotice {
  // The person it is about, or null for the whole list
  rowId: string | null
  text: string
  // The names have to be changed first
  error?: boolean
  // The messages have just been made, so what to check in them is read out too
  made?: boolean
}

const LIST = new Intl.ListFormat('en-GB')

interface BatchCardProps {
  // As typed, one per line or separated by commas
  names: string
  rows: BatchRow[]
  messageOf: (row: BatchRow) => Message
  // Whether a message with the same lines was copied lately
  isRepeat: (row: BatchRow) => boolean
  // How many of the messages differ in more than the name, the sign-off and the P.S.
  different: number
  // Of a connection request, or null when the length does not matter
  limit: number | null
  // What to fill in before there is a whole message to make, or null when there is nothing
  missing: { note: string; field?: FieldId; onShow?: () => void } | null
  // There are P.S. lines that have to be chosen for each person, which nobody here gets
  leavesOutPs: boolean
  notice: BatchNotice | null
  onNamesChange: (names: string) => void
  onMake: () => void
  onGreetingChange: (row: BatchRow, greeting: string) => void
  onShuffle: (row: BatchRow) => void
  onCopy: (row: BatchRow) => void
}

// One message per name, each with other lines, so people who know each other do not get the same text
export function BatchCard({
  names,
  rows,
  messageOf,
  isRepeat,
  different,
  limit,
  missing,
  leavesOutPs,
  notice,
  onNamesChange,
  onMake,
  onGreetingChange,
  onShuffle,
  onCopy,
}: BatchCardProps) {
  // Changing the purpose replaces the page for a moment, so a list in progress comes back open
  const [open, setOpen] = useState(names.trim() !== '' || rows.length > 0)
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const namesError = notice?.rowId === null && notice.error === true
  const copied = rows.filter((row) => row.copiedText !== null).length
  const longNames = rows.filter((row) => greetingChoices(row.name).length > 1).length
  const longNamesNote =
    longNames > 0 &&
    `${longNames === 1 ? '1 name has' : `${longNames} names have`} more than one word. Check the greeting before you copy.`
  const repeated = repeatedNames(rows).map(({ name, numbers }) => ({
    name,
    where: ` (${LIST.format(numbers.map(String))})`,
  }))

  function make() {
    if (!names.trim()) field.current?.focus()
    onMake()
  }

  return (
    <details className="rule-top" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="label-caps cursor-pointer py-4">
        <h2 className="inline">Several people at once</h2>
      </summary>
      {open && (
        <div className="space-y-6 pb-4">
          <div className="space-y-2">
            <Label htmlFor={`${id}-names`}>Names</Label>
            <p id={`${id}-hint`} className="text-muted-foreground max-w-md text-sm">
              One per line, or separated by commas, up to {MAX_RECIPIENTS}. First names are enough. With full names, you
              choose how to greet each person, but “Smith, John” counts as two people. Everyone gets a different mix of
              lines, with the purpose and details above. Parts you locked are the same for everyone.
              {leavesOutPs && ' A P.S. you only use when you choose it is left out.'} Names are never saved.
            </p>
            <Textarea
              ref={field}
              id={`${id}-names`}
              rows={5}
              value={names}
              placeholder={'Sarah\nOmar\nLena'}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={namesError ? true : undefined}
              aria-describedby={namesError ? `${id}-notice ${id}-hint` : `${id}-hint`}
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
                {missing.field || missing.onShow ? (
                  <button
                    type="button"
                    className="hover:text-foreground focus-visible:ring-ring cursor-pointer text-left underline underline-offset-2 focus-visible:outline-hidden focus-visible:ring-[3px]"
                    onClick={() => (missing.field ? focusField(missing.field) : missing.onShow?.())}
                  >
                    {missing.note}
                  </button>
                ) : (
                  missing.note
                )}
              </p>
            )}
            <p
              id={`${id}-notice`}
              role="status"
              className={cn('text-sm', namesError ? 'text-destructive' : 'text-muted-foreground')}
            >
              {notice?.rowId === null && notice.text}
              {/* On screen these are above the messages, where nobody would hear them */}
              {notice?.made && (
                <span className="sr-only">
                  {longNamesNote && ` ${longNamesNote}`}
                  {repeated.length > 0 &&
                    ` On the list more than once: ${repeated.map(({ name, where }) => name + where).join(', ')}.`}
                </span>
              )}
            </p>
          </div>

          {rows.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm font-medium tabular-nums">
                {copied} of {rows.length} copied
              </p>
              {different < rows.length && (
                <p className="text-muted-foreground max-w-md text-sm">
                  {rows.length} people, but only {different} different {different === 1 ? 'message' : 'messages'}, so
                  some get the same lines. Unlock a part or write more of your own lines, then make them again.
                </p>
              )}
              {longNamesNote && (
                <p className="text-muted-foreground max-w-md text-sm">
                  {longNamesNote} If the one you want isn’t there, change the name in the list and make them again.
                </p>
              )}
              {repeated.length > 0 && (
                <p className="text-muted-foreground max-w-md text-sm break-words">
                  On the list more than once:{' '}
                  {repeated.map(({ name, where }, index) => (
                    <Fragment key={name}>
                      {index > 0 && ', '}
                      <bdi>{name}</bdi>
                      {where}
                    </Fragment>
                  ))}
                  .
                </p>
              )}
              <ol className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {rows.map((row, index) => {
                  const message = messageOf(row)
                  const characters = countCharacters(message.text)
                  const over = limit === null ? 0 : characters - limit
                  const isCopied = row.copiedText === message.text
                  const greetings = greetingChoices(row.name)
                  // Two people can have the same name, so the number tells their buttons apart
                  const who = `message ${index + 1}, for ${row.name}`
                  return (
                    <li key={row.id} className="bg-card min-w-0 border p-3">
                      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                        <div className="min-w-0 text-sm">
                          <p className="font-medium break-words">
                            {index + 1}. <bdi>{row.name}</bdi>
                          </p>
                          <p className="text-muted-foreground tabular-nums">
                            {limit === null ? `${characters} characters` : `${characters} / ${limit}`}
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
                      {greetings.length > 1 && (
                        <div className="mt-3 text-sm">
                          <p id={`${id}-greeting-${row.id}`} className="text-muted-foreground">
                            Greet as<span className="sr-only">, {who}</span>
                          </p>
                          <SegmentedControl
                            labelledBy={`${id}-greeting-${row.id}`}
                            value={row.greeting}
                            options={greetings.map((greeting) => ({ value: greeting, label: greeting }))}
                            onValueChange={(greeting) => onGreetingChange(row, greeting)}
                            // As wide as the names are, which can be long
                            className="flex flex-wrap *:max-w-full *:break-words"
                          />
                        </div>
                      )}
                      <p className="bg-muted font-typed mt-3 p-3 leading-relaxed break-words whitespace-pre-wrap">
                        {message.text}
                      </p>
                      {/* Not a status: copying one message can bring this up under many others at once */}
                      {over <= 0 && message.complete && isRepeat(row) && (
                        <p className="text-muted-foreground mt-3 text-sm">
                          You copied a message with these lines recently. Shuffle it or unlock a part to make it
                          different.
                        </p>
                      )}
                      <p role="status" className="text-muted-foreground mt-3 text-sm empty:mt-0">
                        {notice?.rowId === row.id
                          ? notice.text
                          : over > 0
                            ? `No mix of lines fits with this name. ${FIT_ADVICE}`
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
