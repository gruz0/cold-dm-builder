import { ArrowRight, Check, ChevronDown, ChevronUp, Copy, Lock, LockOpen, Shuffle, Undo2 } from 'lucide-react'
import { type ReactNode, useId, useRef } from 'react'
import { FORMATS, type Format } from '../content'
import {
  FIT_ADVICE,
  isBreakable,
  type LineBreaks,
  type Locks,
  type Message,
  PART_LABELS,
  type Part,
  PREMIUM_REQUEST_LIMIT,
  REQUEST_LIMIT,
} from '../lib/builder'
import { keepInPlace } from '../lib/scroll'
import { cn } from '../lib/utils'
import { MessageBar } from './message-bar'
import { focusField } from './setup-fields'
import { Button } from './ui/button'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { Label } from './ui/label'
import { SegmentedControl } from './ui/segmented-control'
import { Switch } from './ui/switch'

// Each part gets its own tint in the message and the same colour on its row, so the two can be matched by eye.
// The row's label and the highlight on hover or focus do the same job for anyone who cannot tell the tints apart.
const PART_STYLES: Record<Part, { mark: string; dot: string }> = {
  opener: { mark: '[--marker:var(--part-opener)]', dot: 'bg-part-opener' },
  context: { mark: '[--marker:var(--part-context)]', dot: 'bg-part-context' },
  ask: { mark: '[--marker:var(--part-ask)]', dot: 'bg-part-ask' },
  signoff: { mark: '[--marker:var(--part-signoff)]', dot: 'bg-part-signoff' },
  ps: { mark: '[--marker:var(--part-ps)]', dot: 'bg-part-ps' },
}

type SwitchablePart = 'opener' | 'signoff' | 'ps'

const ROWS: Part[] = ['opener', 'context', 'ask', 'signoff', 'ps']

interface MessageCardProps {
  message: Message
  // The opener, sign-off and P.S. rows are always there, to switch them; their lines are only in the message while on
  openerOn: boolean
  signoffOn: boolean
  psOn: boolean
  locks: Locks
  breaks: LineBreaks
  // Parts that have a line to show: the others have nothing to shuffle or lock
  filled: Record<Part, boolean>
  // How many of their own lines the user has for each part, for the label of "Choose"
  ownCounts: Record<Part, number>
  format: Format
  // The purpose works in one format only, so there is nothing to choose
  fixedFormat: boolean
  onFormatChange: (format: Format) => void
  // They have LinkedIn Premium, so a connection request can be longer
  premium: boolean
  onPremiumChange: (premium: boolean) => void
  characters: number
  // Of a connection request, or null when the length does not matter
  limit: number | null
  notice: string | null
  status: string
  copied: boolean
  activePart: Part | null
  onActivePartChange: (part: Part | null) => void
  onShuffle: (part: Part) => void
  onToggleLock: (part: Part) => void
  onToggleBreak: (part: Part) => void
  // From the row of a part that is off
  onTurnOn: (part: Part) => void
  onOpenerOnChange: (on: boolean) => void
  onSignoffOnChange: (on: boolean) => void
  onPsOnChange: (on: boolean) => void
  // There is an earlier message to return to
  canUndo: boolean
  onUndo: () => void
  onShuffleAll: () => void
  // With an element to keep in place, for a button that is below the message
  onCopy: (anchor?: Element | null) => void
  // The message for this recipient has been copied
  canMoveOn: boolean
  // Moving on also clears details they typed for this person
  clearsDetails: boolean
  onNextPerson: () => void
  // Asks to pass the app on, under the message
  sharePrompt: ReactNode
  // The row whose lines are open, or null
  openPart: Part | null
  onOpenPartChange: (part: Part | null) => void
  // Opens a row's lines and takes the keyboard there
  onShowPanel: (part: Part) => void
  // What opens under a row: the lines to choose from and the user's own lines
  renderPanel: (part: Part) => ReactNode
  className?: string
}

// These row buttons are icons, and a title never shows on a touch screen. Screen readers hear each button's own name.
const ICON_KEY = [
  { icon: Shuffle, text: 'Another line' },
  { icon: LockOpen, text: 'Keep when shuffling' },
]

function chooseId(part: Part) {
  return `choose-${part}`
}

// Takes the keyboard to a row's "Choose", scrolling it into view
export function focusChoose(part: Part) {
  document.getElementById(chooseId(part))?.focus()
}

// The least of a row's lines that has to be on screen after opening them from the message
const ENOUGH_LINES = 280

// After opening a row's lines from the message, which is above the rows on a narrow screen
function settleOpened(part: Part) {
  const row = document.getElementById(chooseId(part))?.closest('li')
  if (!row) return
  const { top } = row.getBoundingClientRect()
  if (top < 0 || top > window.innerHeight - ENOUGH_LINES) row.scrollIntoView({ block: 'start' })
}

// How long the second click of a double click can take
const DOUBLE_CLICK = 500

// Opening a row's lines can scroll them under the pointer, and the second click of a double click would then choose one
function dropSecondClick() {
  const drop = (event: MouseEvent) => {
    if (event.detail < 2) return
    event.preventDefault()
    event.stopPropagation()
  }
  window.addEventListener('click', drop, { capture: true })
  setTimeout(() => window.removeEventListener('click', drop, { capture: true }), DOUBLE_CLICK)
}

// From an open list, which has taken the message off the screen. The list stays open.
function showMessage() {
  document.getElementById('your-message')?.focus({ preventScroll: true })
  document.getElementById('message-preview')?.scrollIntoView({ block: 'center' })
}

// After opening or closing a row's lines. A list above that closed can take the start of this one off the screen, and
// closing a long one from its far end leaves the message above out of view.
function settleRow(row: Element | null, opened: boolean, wasStuck: boolean) {
  if (!row) return
  const { top } = row.getBoundingClientRect()
  if (opened) {
    if (top < 0) row.scrollIntoView({ block: 'start' })
  } else if (wasStuck || top < 0) row.scrollIntoView({ block: 'center' })
}

export function MessageCard({
  message,
  openerOn,
  signoffOn,
  psOn,
  locks,
  breaks,
  filled,
  ownCounts,
  format,
  fixedFormat,
  onFormatChange,
  premium,
  onPremiumChange,
  characters,
  limit,
  notice,
  status,
  copied,
  activePart,
  onActivePartChange,
  onShuffle,
  onToggleLock,
  onToggleBreak,
  onTurnOn,
  onOpenerOnChange,
  onSignoffOnChange,
  onPsOnChange,
  canUndo,
  onUndo,
  onShuffleAll,
  onCopy,
  canMoveOn,
  clearsDetails,
  onNextPerson,
  sharePrompt,
  openPart,
  onOpenPartChange,
  onShowPanel,
  renderPanel,
  className,
}: MessageCardProps) {
  const over = limit === null ? 0 : characters - limit
  const noticeId = useId()
  const premiumId = useId()
  const formatLabelId = useId()
  const SWITCHES: Record<SwitchablePart, { label: string; onChange: (on: boolean) => void }> = {
    opener: { label: 'Add an opener to the message', onChange: onOpenerOnChange },
    signoff: { label: 'Add a sign-off to the message', onChange: onSignoffOnChange },
    ps: { label: 'Add a P.S. to the message', onChange: onPsOnChange },
  }
  const panelId = useId()
  const rows = useRef<HTMLDivElement>(null)

  function showLines(part: Part) {
    onShowPanel(part)
    dropSecondClick()
    setTimeout(() => settleOpened(part))
  }

  return (
    <Card className={className}>
      <CardHeader>
        {/* In the heading, so a longer or shorter message never moves these buttons */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <CardTitle>
            <h2 id="your-message" tabIndex={-1} className="scroll-mt-10 outline-none">
              Your message
            </h2>
          </CardTitle>
          {/* Wraps for someone with large text on a narrow screen, and so do the rows of buttons below */}
          <div className="flex flex-wrap gap-2">
            {/* Not `disabled`: going back to the first message would then drop the keyboard focus */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
              aria-disabled={!canUndo}
              title="Go back to the previous message"
              onClick={onUndo}
            >
              <Undo2 />
              <span className="sr-only sm:not-sr-only">Undo</span>
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={onShuffleAll}>
              <Shuffle />
              Shuffle all
            </Button>
            {/* A fixed width, so "Copied" does not nudge the button beside it. Not `disabled` while something is
                missing: the keyboard would skip it, and nobody would hear what to add. */}
            <Button
              type="button"
              size="sm"
              className="aria-disabled:hover:bg-primary min-w-24 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              aria-disabled={!message.complete}
              aria-describedby={message.complete ? undefined : noticeId}
              onClick={() => onCopy()}
            >
              {copied ? <Check /> : <Copy />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
            {/* Always here, so it does not push the others aside when it starts to work */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-transparent"
              aria-disabled={!canMoveOn}
              aria-label="Next person"
              title={
                !canMoveOn
                  ? 'Copy this message first'
                  : clearsDetails
                    ? 'Pick other lines, clear what you typed for this person, and type the next name'
                    : 'Pick other lines and type the next name'
              }
              onClick={onNextPerson}
            >
              <span>
                Next<span className="hidden sm:inline"> person</span>
              </span>
              <ArrowRight />
            </Button>
          </div>
        </div>
      </CardHeader>
      {/* Two columns: the text on one side, the controls on the other. A longer or shorter line only changes the
          text side, so no button moves under the pointer. In one column the rows are below the text, and keepInPlace does
          the same for shuffling and choosing a line. */}
      <CardContent className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start lg:gap-8">
        <div className="space-y-4 lg:sticky lg:top-6">
          {/* Where the message is going decides the limit, so the choice sits beside the count. Above the text, so a
              longer or shorter message never moves it. */}
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-0 text-sm">
              <p className="leading-9 tabular-nums">
                {limit === null ? `${characters} characters` : `${characters} / ${limit}`}
                {over > 0 && <span className="text-destructive font-medium"> · {over} over the limit</span>}
              </p>
              {/* The count changes with every letter, so only this is read out, once, on going over */}
              <p id={noticeId} role="status" className="text-muted-foreground">
                {over > 0 && <span className="sr-only">Over the limit. </span>}
                {notice ?? (over > 0 ? `Shuffle all to try other lines. ${FIT_ADVICE}` : null)}
              </p>
            </div>
            {fixedFormat ? (
              // Still said, so nobody pastes it into a connection request by habit
              <p className="text-muted-foreground text-sm leading-9">
                {FORMATS.find((option) => option.value === format)?.label} only
              </p>
            ) : (
              <>
                <span id={formatLabelId} className="sr-only">
                  Where you will paste the message
                </span>
                <SegmentedControl
                  labelledBy={formatLabelId}
                  value={format}
                  options={FORMATS}
                  onValueChange={onFormatChange}
                  className="w-full grid-cols-1 min-[23.4375rem]:w-auto min-[23.4375rem]:grid-cols-2 [&>button]:whitespace-nowrap"
                />
              </>
            )}
          </div>

          {limit !== null && (
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <Switch
                  id={premiumId}
                  checked={premium}
                  onCheckedChange={onPremiumChange}
                  aria-describedby={`${premiumId}-hint`}
                />
                <Label htmlFor={premiumId}>I have LinkedIn Premium</Label>
              </div>
              <p id={`${premiumId}-hint`} className="text-muted-foreground text-sm">
                Raises the limit from {REQUEST_LIMIT} to {PREMIUM_REQUEST_LIMIT} characters.
              </p>
            </div>
          )}

          {/* The margin leaves room for the sheet underneath */}
          <div
            id="message-preview"
            className="sheet font-typed mr-2 mb-2 min-h-44 p-4 leading-relaxed sm:text-[1.0625rem] break-words whitespace-pre-wrap sm:p-6"
          >
            {message.segments.map((segment, index) => {
              const key = `${index}-${segment.kind}-${segment.part ?? ''}`
              if (segment.kind === 'plain' || !segment.part) return <span key={key}>{segment.text}</span>
              const active = activePart === segment.part
              const { part, field } = segment
              const noteClass = cn(
                'text-muted-foreground border border-dashed px-1 font-sans text-sm',
                active && 'border-foreground/60',
              )
              if (segment.kind === 'note' && (field || segment.opensPanel)) {
                // The note says what is missing, so it also takes you to the place to add it or show it again
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => (field ? focusField(field) : showLines(part))}
                    className={cn(
                      noteClass,
                      'hover:text-foreground hover:border-foreground/60 focus-visible:ring-ring cursor-pointer text-left whitespace-normal focus-visible:outline-hidden focus-visible:ring-[3px]',
                    )}
                  >
                    {segment.text}
                  </button>
                )
              }
              return segment.kind === 'note' ? (
                <span key={key} className={noteClass}>
                  {segment.text}
                </span>
              ) : (
                // biome-ignore lint/a11y/noStaticElementInteractions: a shortcut for the pointer. The keyboard and screen readers have the same in the row's "Choose", and here the message reads as text
                // biome-ignore lint/a11y/useKeyWithClickEvents: the same
                <span
                  key={key}
                  data-part={part}
                  onClick={() => {
                    // They were selecting the text, to copy it themselves
                    if (window.getSelection()?.isCollapsed === false) return
                    showLines(part)
                  }}
                  onPointerEnter={() => onActivePartChange(part)}
                  onPointerLeave={() => onActivePartChange(null)}
                  className={cn(
                    'marker cursor-pointer',
                    PART_STYLES[part].mark,
                    // Under the pointer or the keyboard, the highlighter covers the whole line
                    active && 'ring-foreground/50 bg-(--marker) ring-2',
                  )}
                >
                  {segment.text}
                </span>
              )
            })}
          </div>

          {/* For the pointer only, like the shortcut it is about. The padding clears the sheet underneath. */}
          <p aria-hidden data-pointer-hint className="text-muted-foreground pt-2 text-sm">
            Click or tap a highlighted line to change it.
          </p>

          {sharePrompt}
        </div>

        <div ref={rows} className="space-y-4">
          <ul aria-hidden className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {ICON_KEY.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-1.5">
                <Icon className="size-3.5 shrink-0" />
                {text}
              </li>
            ))}
          </ul>

          <ul>
            {ROWS.map((part) => {
              const label = PART_LABELS[part]
              const inSentence = part === 'ps' ? label : label.toLowerCase()
              const expanded = openPart === part
              const ownCount = ownCounts[part]
              const switchable = part !== 'context' && part !== 'ask'
              const on = part === 'opener' ? openerOn : part === 'signoff' ? signoffOn : psOn
              const live = !switchable || on
              // With no opener, the context always starts on a new line under the greeting, so there is nothing to choose
              const forcedBreak = part === 'context' && !openerOn
              return (
                <li key={part} className="space-y-2 border-b py-1.5">
                  {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would restyle the button row; hover and focus only highlight the matching text in the message */}
                  <div
                    role="group"
                    aria-label={`${label} controls`}
                    className={cn(
                      'flex flex-wrap items-center justify-end gap-2',
                      // The list can be longer than the screen, so the button that closes it stays in reach
                      expanded && 'bg-background sticky top-0 z-10 -mt-1.5 mb-0 pt-1.5 pb-2',
                    )}
                    onPointerEnter={() => onActivePartChange(part)}
                    onPointerLeave={() => onActivePartChange(null)}
                    onFocus={() => onActivePartChange(part)}
                    onBlur={() => onActivePartChange(null)}
                  >
                    <span
                      aria-hidden
                      className={cn('h-2.5 w-5 shrink-0', PART_STYLES[part].dot, !live && 'opacity-40')}
                    />
                    <span className="flex flex-1 items-baseline gap-2 text-sm font-medium">
                      <span className={cn(!live && 'text-muted-foreground')}>{label}</span>
                      {!live && <span className="text-muted-foreground text-xs font-normal">Off</span>}
                    </span>
                    {!live && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`Turn on ${label}`}
                        onClick={() => onTurnOn(part)}
                      >
                        Turn on
                      </Button>
                    )}
                    {live && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          disabled={!filled[part] || locks[part]}
                          aria-label={`Shuffle ${label}`}
                          title={`Pick another ${inSentence}`}
                          onClick={(event) => keepInPlace(event.currentTarget, () => onShuffle(part))}
                        >
                          <Shuffle />
                        </Button>
                        <Button
                          type="button"
                          variant={locks[part] ? 'on' : 'outline'}
                          size="icon-sm"
                          disabled={!filled[part]}
                          aria-pressed={locks[part]}
                          aria-label={`Lock ${label}`}
                          title={`Keep ${label} when shuffling all`}
                          onClick={() => onToggleLock(part)}
                        >
                          {locks[part] ? <Lock /> : <LockOpen />}
                        </Button>
                      </>
                    )}
                    <Button
                      id={chooseId(part)}
                      type="button"
                      variant={expanded ? 'on' : 'outline'}
                      size="sm"
                      // A fixed width, so the thicker border of an open one does not nudge the buttons beside it
                      className="w-26"
                      aria-expanded={expanded}
                      aria-controls={`${panelId}-${part}`}
                      aria-label={`Choose or write ${inSentence} lines${ownCount > 0 ? ` (you have ${ownCount})` : ''}`}
                      title="Choose a line, or write your own"
                      onClick={(event) => {
                        const row = event.currentTarget.closest('li')
                        const wasStuck = expanded && row !== null && row.getBoundingClientRect().top < 0
                        onOpenPartChange(expanded ? null : part)
                        setTimeout(() => settleRow(row, !expanded, wasStuck))
                      }}
                    >
                      Choose
                      {expanded ? <ChevronUp /> : <ChevronDown />}
                    </Button>
                  </div>
                  {expanded && (
                    <div id={`${panelId}-${part}`} data-lines className="bg-muted space-y-4 border p-3">
                      {switchable && (
                        <div className="flex items-center justify-between gap-4">
                          <Label htmlFor={`${panelId}-${part}-switch`}>{SWITCHES[part as SwitchablePart].label}</Label>
                          <Switch
                            id={`${panelId}-${part}-switch`}
                            checked={on}
                            onCheckedChange={SWITCHES[part as SwitchablePart].onChange}
                          />
                        </div>
                      )}
                      {isBreakable(part) && live && !forcedBreak && (
                        <div className="flex items-center justify-between gap-4">
                          <Label htmlFor={`${panelId}-${part}-break`}>Empty line before the {inSentence}</Label>
                          <Switch
                            id={`${panelId}-${part}-break`}
                            checked={breaks[part]}
                            onCheckedChange={() => onToggleBreak(part)}
                          />
                        </div>
                      )}
                      {renderPanel(part)}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>

          {openPart && (
            <MessageBar
              characters={characters}
              limit={limit}
              notice={notice}
              noticeId={noticeId}
              complete={message.complete}
              copied={copied}
              onShowMessage={showMessage}
              onCopy={() => onCopy(rows.current)}
            />
          )}
        </div>

        <p role="status" className="sr-only">
          {status}
        </p>
      </CardContent>
    </Card>
  )
}
