import { useEffect, useRef, useState } from 'react'
import { trackEvent } from '../analytics'
import {
  EMPTY_MESSAGE_FIELDS,
  type FieldId,
  isMessageField,
  type MessageFields,
  PS_EXAMPLES,
  PURPOSES,
  type Purpose,
  type PurposeId,
  type Relationship,
  type RequestFrom,
} from '../content'
import {
  type BatchRow,
  countDifferent,
  greetRow,
  hasOtherLines,
  MAX_RECIPIENTS,
  makeBatch,
  parseNames,
  refreshBatch,
  repeatsRecent,
  rowMessage,
  shuffleRow,
} from '../lib/batch'
import {
  buildPools,
  copyBuiltIn,
  copyProblem,
  countCharacters,
  droppedLocksNotice,
  EMPTY_SELECTION,
  editableText,
  editProblem,
  effectiveFormat,
  effectiveRelationship,
  isBreakable,
  isRepeat,
  limitFor,
  type Message,
  messageFor,
  messageLength,
  moveAwayFromRecent,
  NO_OTHER_LINE,
  newLineProblem,
  newSignoffProblem,
  nothingFits,
  type OwnLine,
  type OwnLinePart,
  PART_LABELS,
  type Part,
  type Pools,
  type PsLine,
  readCopy,
  reconcile,
  repeatOf,
  type Selection,
  type Settings,
  type ShuffleContext,
  shuffle,
  signoffRepeatOf,
  textFor,
  unlockedParts,
} from '../lib/builder'
import { copyText } from '../lib/clipboard'
import { downloadText } from '../lib/download'
import { applyExample, type Example, matchesExample, pickExample, showExampleLines } from '../lib/example'
import { type History, remember, stepBack } from '../lib/history'
import { restoreLine } from '../lib/lines'
import { applyLink, type LinkValues, linkOnPage, linkTo, takeLink } from '../lib/link'
import { clearsDetails, detailsForNextPerson, droppedPsNotice, nextPerson } from '../lib/next-person'
import { setupPrompt } from '../lib/prompt'
import { applyReset, type ResetChoice, resetCounts } from '../lib/reset'
import { articleOverrideFor, fieldsFor, withDetail, withOtherArticle } from '../lib/role'
import { keepInPlace, scrollToShow } from '../lib/scroll'
import { linesIn, lineUse, localDate, mergeSent, recentMixes, type SentMessage, writtenLine } from '../lib/sent'
import { bringBack, putAside, type SetAside } from '../lib/set-aside'
import { createSetup, createSetupFile, createSnapshot, parseSnapshot, type SetupSource } from '../lib/snapshot'
import { firstStep, nextStep, previousStep, type Step, stepAfterExample, stepsFor } from '../lib/steps'
import {
  clearMessage,
  loadHiddenLines,
  loadMessage,
  loadOwnLines,
  loadProfile,
  loadPsLines,
  loadSent,
  loadSignoffLines,
  type Profile,
  saveHiddenLines,
  saveMessage,
  saveOwnLines,
  saveProfile,
  savePsLines,
  saveSignoffLines,
} from '../lib/storage'
import { type Page, pageFits } from '../pages'
import { BatchCard, type BatchNotice } from './batch-card'
import { focusQuestion, GuidedStep } from './guided-step'
import { HomeAbout } from './home-about'
import { HOME_COLUMNS, HomeExample } from './home-example'
import { focusChoose, MessageCard } from './message-card'
import type { DraftProps, LineDraft, OwnLinesHandlers } from './own-lines-editor'
import { PageExamples } from './page-examples'
import { PageLines } from './page-lines'
import { type Hiding, PartPanel } from './part-panel'
import { SavedSetup } from './saved-setup'
import { SentCard, useSent } from './sent-card'
import { SetupCard } from './setup-card'
import { focusRecipient } from './setup-fields'
import type { LoadResult } from './setup-loader'
import { SharePrompt, useShare } from './share-prompt'
import { SimpleLinesPanel } from './simple-lines-panel'
import { useStepHistory } from './use-step-history'

interface State {
  profile: Profile
  psLines: PsLine[]
  signoffLines: PsLine[]
  ownLines: OwnLine[]
  // Built-in lines that are never picked, by their text
  hiddenLines: string[]
  // The copied messages, so that new ones are not like the latest. useSent saves them and keeps this up to date.
  sentMessages: SentMessage[]
  // Typed for each message and never saved
  recipient: string
  // The same, for the details that can name someone else
  messageFields: MessageFields
  // The same, for writing to several people at once: the names as typed, and a message for each
  names: string
  batch: BatchRow[]
  batchNotice: BatchNotice | null
  // Who the message was last copied for, which is '' without a name. Null when it has not been copied for anyone yet.
  copiedFor: string | null
  selection: Selection
  // Lines that a switch or an emptied detail took out of the message, to put back when they can be used again
  setAside: SetAside
  // The messages shown before this one, for the Undo button
  history: History
  // Visible next to the counter: why a shuffle did nothing
  notice: string | null
  // The notice that stays while the next name is typed, because "Next person" takes the keyboard to that field
  keptNotice: string | null
  // For screen readers only
  status: string
  // The first-visit question being asked, or null once the builder itself is showing
  step: Step | null
  // First-visit questions that the link they came from has already answered
  answered: Step[]
  // First-visit questions they have answered themselves, to show the answer when they go back
  chosen: Step[]
  // They came from a link that fills in the builder, so they know what it is for
  fromLink: boolean
  // They have done something that leads to a question, so the question gets the keyboard. Not so on arrival.
  asked: boolean
  // The example they pressed "Use this one" on. Its lines go in the message after the last question.
  example: Example | null
}

interface Derived {
  purpose: Purpose
  settings: Settings
  pools: Pools
  context: ShuffleContext
}

function derive(state: State): Derived {
  const { profile, psLines, signoffLines, ownLines, hiddenLines, sentMessages } = state
  const purpose = PURPOSES.find((candidate) => candidate.id === profile.purposeId) ?? PURPOSES[0]
  // What applies to this purpose. The saved choice is left alone for the other purposes.
  const format = effectiveFormat(purpose, profile.format)
  const settings: Settings = {
    purpose,
    relationship: profile.relationship,
    requestFrom: profile.requestFrom,
    format,
    fields: fieldsFor(profile, state.messageFields),
    articleOverride: articleOverrideFor(profile),
    openerOn: profile.openerOn,
    psOn: profile.psOn,
    psLines,
    signoffOn: profile.signoffOn,
    signoffLines,
    ownLines,
    hiddenLines,
  }
  const pools = buildPools(settings)
  const context: ShuffleContext = {
    selection: state.selection,
    pools,
    limit: limitFor(format, profile.premium),
    name: state.recipient,
    signature: profile.fields.signature,
    openerOn: profile.openerOn,
    signoffOn: profile.signoffOn,
    psOn: profile.psOn,
    breaks: profile.lineBreaks,
    recent: recentMixes(sentMessages, purpose.id, pools, { ownLines, signoffLines, psLines }),
  }
  return { purpose, settings, pools, context }
}

function initialState(link: LinkValues, page: Page | null, fromHash: boolean): State {
  const profile = loadProfile()
  // The message from before a reload. A link is for someone else, who should not get the last person's message.
  const open = profile.setupDone && !fromHash ? loadMessage() : null
  const psLines = loadPsLines()
  const state: State = {
    profile,
    psLines,
    signoffLines: loadSignoffLines(),
    ownLines: loadOwnLines(),
    hiddenLines: loadHiddenLines(),
    sentMessages: loadSent() ?? [],
    recipient: '',
    // The name is not saved, so after a reload it was copied for the empty one that is there now
    copiedFor: open?.copied ? '' : null,
    messageFields: EMPTY_MESSAGE_FIELDS,
    names: '',
    batch: [],
    batchNotice: null,
    selection: EMPTY_SELECTION,
    setAside: open?.setAside ?? {},
    history: [],
    notice: null,
    keptNotice: null,
    status: '',
    step: profile.setupDone ? null : 'purpose',
    answered: [],
    chosen: [],
    fromLink: false,
    asked: false,
    example: null,
  }
  // The details for one person are not saved either. A line that needs one waits until it is typed again.
  return openLink(withAllowedLines(state, open?.selection ?? EMPTY_SELECTION, true), link, page)
}

// Under the button that made the list. It stays until the list is used or made again, and not only until the next letter.
const LIST_CHANGED: BatchNotice = {
  rowId: null,
  text: 'Some of these messages have other lines now, because something above changed.',
}

// Keeps every pick that is still allowed, in the message and in the list for several people. When that puts another line
// in the message, it should not be like the messages copied lately, and a connection request has to fit again: with
// other lines for the same parts if there are any, or else with other lines for the rest too.
// With `keepLines`, a line that has to go is remembered, and one that can be used again comes back.
function withAllowedLines(state: State, shown: Selection, keepLines = false): State {
  const { pools } = derive(state)
  const selection = keepLines ? bringBack(shown, state.setAside, pools) : shown
  const cameBack = (Object.keys(shown.picks) as Part[]).some((part) => selection.picks[part] !== shown.picks[part])
  const allowed = { ...state, selection: reconcile(selection, pools) }
  const parts = Object.keys(selection.picks) as Part[]
  const replaced = parts.filter((part) => allowed.selection.picks[part] !== selection.picks[part])
  const next =
    replaced.length > 0 || cameBack
      ? fitRequest(
          fitRequest({ ...allowed, selection: moveAwayFromRecent(replaced, derive(allowed).context) }, replaced),
        )
      : allowed
  // A line that could have stayed made room for another one. Undo returns it.
  const gaveWay = parts.some((part) => !replaced.includes(part) && next.selection.picks[part] !== selection.picks[part])
  const batch = refreshBatch(state.batch, derive(next).context)
  return {
    ...next,
    setAside: keepLines ? putAside(state.setAside, shown, next.selection, pools) : state.setAside,
    history: gaveWay ? remember(state.history, selection.picks) : state.history,
    batch,
    batchNotice: hasOtherLines(state.batch, batch) ? LIST_CHANGED : state.batchNotice,
  }
}

// Applies a change to the details or the lines
function change(
  state: State,
  changes: {
    profile?: Profile
    messageFields?: MessageFields
    psLines?: PsLine[]
    signoffLines?: PsLine[]
    ownLines?: OwnLine[]
    hiddenLines?: string[]
  },
  keepLines = false,
): State {
  const batchNotice = state.batchNotice === LIST_CHANGED ? LIST_CHANGED : null
  const next = { ...state, ...changes, notice: null, batchNotice, status: '' }
  // Going back to choose something else is choosing another message
  const example = next.example && matchesExample(next.profile, next.example) ? next.example : null
  return withAllowedLines({ ...next, example }, state.selection, keepLines)
}

// A connection request that is over the limit: try other lines once, for every unlocked part unless told otherwise
function fitRequest(state: State, targets = unlockedParts(state.selection, state.profile)): State {
  const { context } = derive(state)
  if (context.limit === null || messageLength(context, state.selection.picks) <= context.limit) return state
  const result = shuffle(targets, context)
  return { ...state, selection: result.selection, notice: result.notice }
}

// Fills in what a link says, on arrival or in a page that is already open
function openLink(state: State, link: LinkValues, page: Page | null): State {
  if (Object.keys(link).length === 0) return state
  const { profile, answered } = applyLink(state.profile, link)
  const next = change({ ...state, recipient: link.name ?? state.recipient }, { profile })
  // On the page for connection requests, a saved purpose that cannot be one is asked about again. One that the link
  // names is what they came for.
  const askPurpose = page?.purposeId === null && !link.purposeId && derive(next).purpose.format === 'dm'
  return fitRequest({
    ...next,
    history: profile.purposeId === state.profile.purposeId ? state.history : [],
    // On a first visit the questions start over, without the ones that are answered now
    step: askPurpose ? 'purpose' : profile.setupDone ? null : firstStep(derive(next).purpose, answered),
    answered,
    fromLink: true,
  })
}

const REPEATED_MESSAGE = 'You copied a message with these lines recently. Change or unlock a line to make it different.'

function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

interface ColdDmBuilderProps {
  link: LinkValues
  // The purpose's own page it is on, or the one for connection requests, or null on the home page
  page: Page | null
  // The address had something to fill in, which `link` also has when it only comes from the page
  fromHash: boolean
  // Something the page is not about was chosen
  onLeavePage: () => void
}

export function ColdDmBuilder({ link, page, fromHash, onLeavePage }: ColdDmBuilderProps) {
  const [state, setState] = useState(() => initialState(link, page, fromHash))
  const [copied, setCopied] = useState(false)
  const [activePart, setActivePart] = useState<Part | null>(null)
  // The part whose lines are open, under its row
  const [openPart, setOpenPart] = useState<Part | null>(null)
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const generated = useRef(false)
  // Where the keyboard goes once the questions close, because the button that closed them is gone
  const focusNext = useRef<'your-message' | 'change-purpose' | null>(null)
  // Goes up when the saved lines are replaced or deleted, so an open panel forgets its undo
  const [linesVersion, setLinesVersion] = useState(0)
  // Lines that are typed but not added yet, by where they are typed, so closing a panel does not lose them
  const [drafts, setDrafts] = useState<Record<string, LineDraft | undefined>>({})
  const share = useShare()
  const sent = useSent(() => newId('sent'))
  // Who the last copied message was for. The number tells two people with the same name, or without one, apart.
  const person = useRef({ number: 0, name: '' })

  const { profile, psLines, signoffLines, ownLines, hiddenLines, selection, setAside } = state
  const { purpose, settings, pools, context } = derive(state)
  const { limit } = context
  const compose = (picks: Selection['picks']) => messageFor(context, picks)
  const message = compose(selection.picks)
  const earlier = stepBack(state.history, context)
  // Typing another name is moving on already, and that one has not been copied
  const canMoveOn = state.copiedFor === state.recipient
  // Not for the message they have just copied. Being over the limit matters more.
  const repeated =
    !canMoveOn && message.complete && isRepeat(context) && (limit === null || countCharacters(message.text) <= limit)

  useEffect(() => saveProfile(profile), [profile])
  // Hides the introduction. Before the effect that scrolls to the message, because it changes where that is.
  useEffect(() => {
    document.documentElement.classList.toggle('set-up', profile.setupDone)
  }, [profile.setupDone])
  useEffect(() => savePsLines(psLines), [psLines])
  useEffect(() => saveSignoffLines(signoffLines), [signoffLines])
  useEffect(() => saveOwnLines(ownLines), [ownLines])
  useEffect(() => saveHiddenLines(hiddenLines), [hiddenLines])
  // During the first questions there is no message yet, or none any more
  useEffect(() => {
    if (profile.setupDone) saveMessage({ selection, setAside, copied: canMoveOn })
    else clearMessage()
  }, [profile.setupDone, selection, setAside, canMoveOn])
  useEffect(() => () => clearTimeout(copiedTimer.current), [])
  // Copied here or in another tab, marked or removed
  useEffect(() => setState((current) => ({ ...current, sentMessages: sent.messages })), [sent.messages])

  // Another link opened in this tab only changes what is after the "#", so the page does not load again
  useEffect(() => {
    const onHashChange = () => {
      const next = takeLink()
      if (Object.keys(next).length === 0) return
      setState((current) => openLink({ ...current, asked: true }, linkOnPage(next, page), page))
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [page])

  // Every way to change the purpose or the format ends up here: the pencil, the toggle, a link, a loaded setup and the
  // Danger zone
  const asking = state.step === 'purpose'
  useEffect(() => {
    if (page && !pageFits(page, profile.purposeId, settings.format, asking)) onLeavePage()
  }, [page, profile.purposeId, settings.format, asking, onLeavePage])

  // After the effect above, so that the next question gets the new address. Someone changing the purpose later is not
  // going through the questions.
  const stepBackInBrowser = useStepHistory(
    profile.setupDone ? null : state.step,
    (step) => stepsFor(purpose, state.answered).includes(step),
    go,
  )

  // The first time a whole message is on screen in this visit
  useEffect(() => {
    if (message.complete && state.step === null && !generated.current) {
      generated.current = true
      trackEvent('message-generated')
    }
  }, [message.complete, state.step])

  useEffect(() => {
    const id = focusNext.current
    if (state.step !== null || !id) return
    focusNext.current = null
    const target = document.getElementById(id)
    target?.focus({ preventScroll: true })
    const preview = document.getElementById('message-preview')
    if (id === 'your-message' && target && preview) {
      const top = target.getBoundingClientRect().top + window.scrollY
      const bottom = preview.getBoundingClientRect().bottom + window.scrollY
      window.scrollTo(0, scrollToShow(top, bottom, window.innerHeight))
    } else target?.scrollIntoView({ block: 'nearest' })
  }, [state.step])

  // For the switches and the details. Turning a part off and on, or typing a detail again, gives the same line.
  function updateProfile(patch: Partial<Profile>) {
    setState(change(state, { profile: { ...profile, ...patch } }, true))
  }

  // Applies a change that can take a locked line out of the message. The lock said it would stay, so say that it did not.
  // Changing the answer back does not put the line back in the message. Undo does.
  function changeFit(changes: Parameters<typeof change>[1]) {
    const next = change(state, changes)
    const replaced = (Object.keys(selection.picks) as Part[]).some(
      (part) => next.selection.picks[part] !== selection.picks[part],
    )
    setState({
      ...next,
      history: replaced ? remember(state.history, selection.picks) : next.history,
      notice: droppedLocksNotice(selection.locks, next.selection.locks, next.profile) ?? next.notice,
    })
  }

  // A purpose chosen on the page for connection requests is for one, whatever was saved before
  function onThisPage(next: Profile): Profile {
    return page?.purposeId === null ? { ...next, format: 'request' } : next
  }

  function changeLimit(patch: Pick<Profile, 'format'> | Pick<Profile, 'premium'>) {
    const next = change(state, { profile: { ...profile, ...patch } })
    // The limit, and the lines for direct messages only, can both replace what was shown
    const history = remember(state.history, selection.picks)
    setState(fitRequest({ ...next, history }))
  }

  function go(step: Step | null) {
    setOpenPart(null)
    setState({ ...state, step, asked: true, notice: null, status: '' })
  }

  function withStep(...steps: Step[]): Step[] {
    return [...new Set([...state.chosen, ...steps])]
  }

  function choosePurpose(id: PurposeId) {
    const chosen = PURPOSES.find((candidate) => candidate.id === id) ?? PURPOSES[0]
    const next = change(state, { profile: onThisPage({ ...profile, purposeId: id }) })
    // Someone who is already set up only wanted another purpose; the rest of their answers stand
    if (profile.setupDone) focusNext.current = 'change-purpose'
    // Earlier messages were for another purpose
    const history = id === profile.purposeId ? state.history : []
    if (profile.setupDone) setState({ ...next, history, step: null })
    else advance({ ...next, history, chosen: withStep('purpose') }, nextStep('purpose', chosen, state.answered))
  }

  function chooseRelationship(relationship: Relationship) {
    const next = change(state, { profile: { ...profile, relationship } })
    advance({ ...next, chosen: withStep('relationship') }, nextStep('relationship', purpose, state.answered))
  }

  function chooseRequestFrom(requestFrom: RequestFrom) {
    const next = change(state, { profile: { ...profile, requestFrom } })
    advance({ ...next, chosen: withStep('requestFrom') }, nextStep('requestFrom', purpose, state.answered))
  }

  function chooseExample(example: Example) {
    if (example.text !== state.example?.text) trackEvent('example-used')
    const next = change({ ...state, example }, { profile: onThisPage(applyExample(profile, example)) })
    // On a page of its own the examples stay below the questions, so they may be past the ones this answers
    const past = state.step === 'recipient' || state.step === 'details'
    setState({
      ...next,
      step: past ? state.step : stepAfterExample(example.purpose, state.answered),
      chosen: withStep('purpose', 'relationship', 'requestFrom'),
      asked: true,
    })
  }

  // The next first-visit question, or the builder itself after the last one
  function advance(next: State, step: Step | null) {
    if (step) {
      setState({ ...next, step, asked: true })
      return
    }
    focusNext.current = 'your-message'
    const selection = next.example ? pickExample(next.selection, next.example) : next.selection
    const hiddenLines = next.example ? showExampleLines(next.hiddenLines, next.example) : next.hiddenLines
    const finished = change({ ...next, selection }, { profile: { ...next.profile, setupDone: true }, hiddenLines })
    // A link can ask for a connection request before the details that make the message longer are filled in
    setState(fitRequest({ ...finished, step: null, example: null }))
  }

  // Picking a line by hand locks the part, so shuffling does not take it away again
  function pickLine(part: Part, key: string) {
    setState({
      ...state,
      selection: {
        picks: { ...selection.picks, [part]: key },
        locks: { ...selection.locks, [part]: true },
      },
      history: remember(state.history, selection.picks),
      notice: null,
      status: `${PART_LABELS[part]} chosen and locked.`,
    })
  }

  // Saves an edited copy of a built-in line as one of their own, and uses it like a line picked by hand
  function saveCopy(part: OwnLinePart, original: string, text: string): string | null {
    const line = copyBuiltIn(part, original, text, newId('own'), settings)
    if (!line) return null
    const key = `own:${line.id}`
    const next = change(state, { ownLines: [...ownLines, line] })
    // It can ask for a detail that is not filled in yet, and then it waits in the list
    const usable = derive(next).pools[part].candidates.some((candidate) => candidate.key === key)
    if (!usable) {
      setState({ ...next, status: `${PART_LABELS[part]} saved to your lines.` })
      return key
    }
    setState({
      ...next,
      selection: {
        picks: { ...next.selection.picks, [part]: key },
        locks: { ...next.selection.locks, [part]: true },
      },
      history: remember(state.history, selection.picks),
      status: `${PART_LABELS[part]} saved to your lines, chosen and locked.`,
    })
    return key
  }

  // Changes one of their own lines where it is, so the message only changes when the line is in it
  function saveOwn(part: OwnLinePart, line: OwnLine, text: string) {
    const next = change(state, {
      ownLines: ownLines.map((other) => (other.id === line.id ? { ...line, text } : other)),
    })
    setState({ ...next, status: `${PART_LABELS[part]} line saved.` })
  }

  // Hides or shows a built-in line
  function setHidden(part: Part, hiddenLines: string[], said: string) {
    const next = change(state, { hiddenLines })
    const picked = next.selection.picks[part]
    if (picked === selection.picks[part]) {
      setState({ ...next, status: said })
      return
    }
    const line = textFor(part, derive(next).pools, next.selection.picks)
    // Showing the line again does not put it back in the message. Undo does.
    const history = remember(state.history, selection.picks)
    setState({ ...next, history, status: line ? `${said} ${PART_LABELS[part]} is now: ${line}` : said })
  }

  // A P.S. that is in the message by chance goes when it has to be chosen from now on. A locked one stays.
  function setOnlyWhenChosen(id: string, onlyWhenChosen: boolean) {
    const lines = psLines.map((line) =>
      line.id === id ? { ...line, onlyWhenChosen: onlyWhenChosen || undefined } : line,
    )
    const byChance = onlyWhenChosen && selection.picks.ps === id && !selection.locks.ps
    const base = byChance ? { ...state, selection: { ...selection, picks: { ...selection.picks, ps: null } } } : state
    const next = change(base, { psLines: lines })
    if (next.selection.picks.ps === selection.picks.ps) {
      setState(next)
      return
    }
    const line = textFor('ps', derive(next).pools, next.selection.picks)
    setState({ ...next, status: line ? `Now in the message: ${line}` : 'The message has no P.S. now.' })
  }

  function hidingFor(part: Part): Hiding {
    return {
      hide: (key) => setHidden(part, [...hiddenLines, key], `Hidden: ${key}`),
      show: (key) =>
        setHidden(
          part,
          hiddenLines.filter((text) => text !== key),
          `Shown again: ${key}`,
        ),
    }
  }

  function showPanel(part: Part) {
    setOpenPart(part)
    focusChoose(part)
  }

  // From a row that is off. The button that was clicked goes, so the keyboard moves to the one beside it.
  function turnOn(part: Part) {
    const patch: Partial<Profile> =
      part === 'opener' ? { openerOn: true } : part === 'signoff' ? { signoffOn: true } : { psOn: true }
    setState({
      ...change(state, { profile: { ...profile, ...patch } }, true),
      status: `${PART_LABELS[part]} is on.`,
    })
    // The app has no P.S. lines of its own, so the next thing to do is to write one
    if (part === 'ps' && psLines.length === 0) setOpenPart(part)
    focusChoose(part)
  }

  function setDraft(key: string, draft: LineDraft | undefined) {
    setDrafts((current) => ({ ...current, [key]: draft }))
  }

  function draftAt(key: string): DraftProps {
    return { draft: drafts[key] ?? { text: '' }, onDraftChange: (draft) => setDraft(key, draft) }
  }

  // A screen reader hears the new text: a fixed sentence would only be read out the first time
  function shuffleParts(targets: Part[], announce: (picks: Selection['picks']) => string) {
    const result = shuffle(targets, context)
    setState({
      ...state,
      selection: result.selection,
      history: result.changed ? remember(state.history, selection.picks) : state.history,
      notice: result.notice,
      // The notice is read out where it is shown
      status: result.changed ? announce(result.selection.picks) : '',
    })
  }

  function shuffleAll() {
    const targets = unlockedParts(selection, profile)
    if (targets.length === 0) {
      setState({ ...state, notice: 'Every part is locked. Unlock one to shuffle.', status: '' })
      return
    }
    shuffleParts(targets, (picks) => `Message shuffled. ${compose(picks).text}`)
  }

  function undo() {
    if (!earlier) return
    setState({
      ...state,
      selection: { ...selection, picks: earlier.picks },
      history: earlier.history,
      notice: null,
      status: `Previous message. ${compose(earlier.picks).text}`,
    })
  }

  function toggleLock(part: Part) {
    const locked = !selection.locks[part]
    setState({
      ...state,
      selection: { ...selection, locks: { ...selection.locks, [part]: locked } },
      notice: null,
      status: `${PART_LABELS[part]} ${locked ? 'locked' : 'unlocked'}.`,
    })
  }

  // Remembers which lines were copied, for the list of copied messages. Never for whom.
  function recordCopy(who: string, named: boolean, copiedMessage: Message, picks: Selection['picks']) {
    sent.record(who, named, {
      purposeId: purpose.id,
      relationship: effectiveRelationship(purpose, settings.relationship),
      format: settings.format,
      lines: linesIn(copiedMessage, picks, { ownLines, signoffLines, psLines }),
    })
  }

  // The notice above the rows can come or go with this, and `anchor` is what should not move then
  async function copy(anchor?: Element | null) {
    // Not `disabled`, so the button can say why
    if (!message.complete) return
    const update = (next: (current: State) => State) =>
      anchor ? keepInPlace(anchor, () => setState(next)) : setState(next)
    const { recipient } = state
    // Emptied first, so that copying again is said again
    setState((current) => ({ ...current, status: '' }))
    const copiedOk = await copyText(message.text)
    if (!copiedOk) {
      const notice = 'Could not copy. Select the message and copy it yourself.'
      update((current) => ({ ...current, notice, status: '' }))
      return
    }
    trackEvent('message-copied')
    share.send('copy')
    const name = recipient.trim()
    if (name !== person.current.name) person.current = { number: person.current.number + 1, name }
    recordCopy(`message-${person.current.number}`, name !== '', message, selection.picks)
    setCopied(true)
    update((current) => ({ ...current, notice: null, status: 'Message copied.', copiedFor: recipient }))
    clearTimeout(copiedTimer.current)
    copiedTimer.current = setTimeout(() => setCopied(false), 2000)
  }

  // The same purpose, details and locks, for someone else. What you talked about or worked on goes, and a line that needs it
  // goes too, even when it was locked. So does a P.S. that was chosen for the last person.
  function startNextPerson() {
    if (!canMoveOn) {
      setState({ ...state, notice: copyBlocked ?? 'Copy this message first.', status: '' })
      return
    }
    const cleared = withAllowedLines({ ...state, messageFields: detailsForNextPerson(state.messageFields) }, selection)
    const moved = nextPerson(derive(cleared).context)
    const { selection: next, notice, droppedPs } = moved
    clearTimeout(copiedTimer.current)
    setCopied(false)
    share.send('close')
    person.current = { number: person.current.number + 1, name: '' }
    // The P.S. has a reason of its own
    const locks = droppedPs ? { ...selection.locks, ps: false } : selection.locks
    const dropped =
      [droppedLocksNotice(locks, next.locks, profile), droppedPs ? droppedPsNotice(moved) : null]
        .filter((text) => text !== null)
        .join(' ') || null
    setState({
      ...cleared,
      selection: next,
      // Going back would show what the last person got
      history: [],
      setAside: {},
      recipient: '',
      copiedFor: null,
      notice: dropped ?? notice,
      keptNotice: dropped,
      status: clearsDetails(purpose, state.messageFields) ? 'What you typed for the last person was cleared.' : '',
    })
    focusRecipient()
  }

  function typeRecipient(recipient: string) {
    const notice = state.notice === state.keptNotice ? state.notice : null
    setState({ ...state, recipient, notice, status: '' })
  }

  function makeMessages() {
    const all = parseNames(state.names)
    if (all.length === 0) {
      setState({
        ...state,
        batchNotice: { rowId: null, text: 'Add at least one name first.', error: true },
        status: '',
      })
      return
    }
    const names = all.slice(0, MAX_RECIPIENTS)
    const text =
      all.length > names.length
        ? `You entered ${all.length} names. These are the messages for the first ${names.length}.`
        : `Made ${names.length} ${names.length === 1 ? 'message' : 'messages'}.`
    setState({
      ...state,
      batch: makeBatch(names, state.batch, context, () => newId('person')),
      batchNotice: { rowId: null, text, made: true },
      status: '',
    })
  }

  function shuffleFor(row: BatchRow) {
    const batch = shuffleRow(state.batch, row.id, context)
    if (!batch) {
      const text = limit === null ? NO_OTHER_LINE : nothingFits(limit)
      setState({ ...state, batchNotice: { rowId: row.id, text }, status: '' })
      return
    }
    const shuffled = batch.find((candidate) => candidate.id === row.id) ?? row
    setState({
      ...state,
      batch,
      batchNotice: null,
      status: `Message shuffled. ${rowMessage(shuffled, context).text}`,
    })
  }

  function greetFor(row: BatchRow, greeting: string) {
    const batch = greetRow(state.batch, row.id, greeting, context)
    const greeted = batch.find(({ id }) => id === row.id) ?? row
    // When nothing fits, the row says that instead
    const fits = limit === null || countCharacters(rowMessage(greeted, context).text) <= limit
    const text =
      row.replaced && greeted.picks === row.replaced
        ? 'The lines from before are back.'
        : 'The lines changed too, to fit this greeting.'
    const batchNotice = fits && hasOtherLines(state.batch, batch) ? { rowId: row.id, text } : null
    setState({ ...state, batch, batchNotice, status: '' })
  }

  async function copyFor(row: BatchRow) {
    const copiedMessage = rowMessage(row, context)
    const { text } = copiedMessage
    setState((current) => ({ ...current, status: '' }))
    if (!(await copyText(text))) {
      const batchNotice = { rowId: row.id, text: 'Could not copy. Select the message and copy it yourself.' }
      setState((current) => ({ ...current, batchNotice, status: '' }))
      return
    }
    trackEvent('message-copied')
    share.send('copy-in-list')
    recordCopy(row.id, true, copiedMessage, row.picks)
    setState((current) => ({
      ...current,
      batch: current.batch.map((candidate) =>
        candidate.id === row.id ? { ...candidate, copiedText: text } : candidate,
      ),
      batchNotice: null,
      status: `Message for ${row.name} copied.`,
    }))
  }

  function toggleBreak(part: Part) {
    if (!isBreakable(part)) return
    updateProfile({ lineBreaks: { ...profile.lineBreaks, [part]: !profile.lineBreaks[part] } })
  }

  function snapshot() {
    return createSnapshot({ profile, psLines, signoffLines, ownLines, hiddenLines, selection, settings })
  }

  function prompt() {
    return setupPrompt(createSetup({ profile, psLines, signoffLines, ownLines, hiddenLines, selection }))
  }

  // Returns the name of the file, to look for it by
  function saveFile(): string {
    const name = `cold-dm-builder-${localDate(new Date())}.json`
    const setup = { profile, psLines, signoffLines, ownLines, hiddenLines, selection }
    downloadText(name, createSetupFile(setup, sent.messages), 'application/json')
    return name
  }

  // Replaces the saved details and lines with a setup. Picks that no longer exist are picked again. Copied messages are
  // added to the ones here, because they are a record and not a choice.
  function loadSnapshot(text: string, source: SetupSource): LoadResult {
    const parsed = parseSnapshot(text, source)
    if ('error' in parsed) return { error: parsed.error }
    const { issues, copiedMessages, ...loaded } = parsed
    const here = new Set(sent.messages.map(({ id }) => id))
    const sentMessages = mergeSent(sent.messages, copiedMessages)
    // Another tab may have copied more since
    if (copiedMessages.length > 0) sent.update((current) => mergeSent(current, copiedMessages))
    // A loaded setup is a finished one
    const profile = { ...loaded.profile, setupDone: true }
    // The panel it was pasted into says how it went
    const next: State = {
      ...state,
      ...loaded,
      sentMessages,
      profile,
      history: [],
      step: null,
      notice: null,
      batchNotice: null,
      status: '',
    }
    setLinesVersion(linesVersion + 1)
    setDrafts({})
    setState(withAllowedLines(next, loaded.selection))
    return { issues, added: sentMessages.filter(({ id }) => !here.has(id)).length }
  }

  // Deletes what the Danger zone was asked to. Choosing "choices" starts the first questions again.
  function deleteSaved(choice: ResetChoice) {
    const { sentMessages, ...next } = applyReset(
      { profile, psLines, signoffLines, ownLines, hiddenLines, sentMessages: sent.messages },
      choice,
    )
    if (choice.sentMessages) sent.update(() => sentMessages)
    // Picks and locks go with the choices, and nothing about the recipient, an intro or a call is kept for a new start
    const base: State = choice.choices
      ? {
          ...state,
          selection: EMPTY_SELECTION,
          history: [],
          recipient: '',
          copiedFor: null,
          messageFields: EMPTY_MESSAGE_FIELDS,
          names: '',
          batch: [],
          answered: [],
          chosen: [],
          fromLink: false,
        }
      : state
    if (choice.choices) {
      share.reset()
      setOpenPart(null)
    }
    const after = change(base, next)
    setLinesVersion(linesVersion + 1)
    setDrafts({})
    setState({ ...after, step: next.profile.setupDone ? after.step : 'purpose', asked: true, status: '' })
  }

  function changeField(field: FieldId, value: string) {
    if (isMessageField(field)) {
      setState(change(state, { messageFields: { ...state.messageFields, [field]: value } }, true))
      return
    }
    updateProfile(withDetail(profile, field, value))
  }

  // Not the same as having lines to choose from: a P.S. can be waiting to be chosen
  const filled = Object.fromEntries(
    (Object.keys(pools) as Part[]).map((part) => [part, textFor(part, pools, selection.picks) !== null]),
  ) as Record<Part, boolean>

  // The first part with nothing to say yet. Without it there is no whole message to make for anyone.
  const missingPart = (['opener', 'context', 'ask'] as const).find(
    (part) => !filled[part] && (part !== 'opener' || profile.openerOn),
  )

  // Why the message cannot be copied, or null when it can
  const copyBlocked = missingPart ? (pools[missingPart].copyNote ?? pools[missingPart].note) : null

  const ownCounts = Object.fromEntries(
    (['opener', 'context', 'ask', 'signoff', 'ps'] as const).map((part) => [
      part,
      part === 'ps'
        ? psLines.length
        : part === 'signoff'
          ? signoffLines.length
          : ownLines.filter((line) => line.purposeId === purpose.id && line.part === part).length,
    ]),
  ) as Record<Part, number>

  const ownHandlers: OwnLinesHandlers = {
    onAdd: (part, relationship, text, { dmOnly, requestFrom }) => {
      const line: OwnLine = {
        id: newId('own'),
        purposeId: purpose.id,
        part,
        relationship,
        text: text.trim(),
        ...(dmOnly ? { dmOnly: true } : {}),
        ...(requestFrom ? { requestFrom } : {}),
      }
      const problem = newLineProblem(line, settings)
      if (!problem) setState(change(state, { ownLines: [...ownLines, line] }))
      return problem
    },
    repeatOf: (line) => repeatOf(line, settings),
    onEdit: (id, text) =>
      setState(change(state, { ownLines: ownLines.map((line) => (line.id === id ? { ...line, text } : line)) })),
    onToggleDmOnly: (id, dmOnly) =>
      setState(
        change(state, {
          ownLines: ownLines.map((line) => (line.id === id ? { ...line, dmOnly: dmOnly || undefined } : line)),
        }),
      ),
    onRequestFromChange: (id, requestFrom) =>
      changeFit({ ownLines: ownLines.map((line) => (line.id === id ? { ...line, requestFrom } : line)) }),
    onRemove: (id) => setState(change(state, { ownLines: ownLines.filter((line) => line.id !== id) })),
    onRestore: (line, beforeId) => setState(change(state, { ownLines: restoreLine(ownLines, line, beforeId) })),
  }

  if (state.step !== null) {
    const step = state.step
    // Someone changing the purpose later is not going back through the questions
    const previous = profile.setupDone ? null : previousStep(step, purpose, state.answered)
    // The example and the reasons to try it, for someone who has just arrived on the home page
    const showIntroduction = step === 'purpose' && !page && !profile.setupDone && !state.fromLink
    return (
      <div className="space-y-8">
        <div className={showIntroduction ? HOME_COLUMNS : 'space-y-8'}>
          <GuidedStep
            // On arrival, start at the top of the page, so that a screen reader reads what this is first
            takeFocus={state.asked}
            step={step}
            profile={profile}
            fields={settings.fields}
            purpose={purpose}
            answered={state.answered}
            chosen={state.chosen}
            recipient={state.recipient}
            missing={(missingPart && pools[missingPart].missing) ?? []}
            example={state.example}
            requestsOnly={page?.purposeId === null}
            homeUrl={import.meta.env.BASE_URL}
            canCancel={profile.setupDone}
            onChoosePurpose={choosePurpose}
            onChooseRelationship={chooseRelationship}
            onChooseRequestFrom={chooseRequestFrom}
            onRecipientChange={typeRecipient}
            onFieldChange={changeField}
            onToggleArticle={() => updateProfile(withOtherArticle(profile))}
            onNext={() => go(nextStep(step, purpose, state.answered))}
            onBack={previous ? () => !stepBackInBrowser(previous) && go(previous) : null}
            onCancel={() => {
              focusNext.current = 'change-purpose'
              go(null)
            }}
            onFinish={() => advance(state, null)}
          />
          {showIntroduction && <HomeExample used={state.example} onUse={chooseExample} />}
          {page && !profile.setupDone && (
            <>
              <PageExamples page={page} used={state.example} onUse={chooseExample} />
              {page.purposeId && <PageLines page={page} onStart={focusQuestion} />}
            </>
          )}
        </div>
        {showIntroduction && <HomeAbout onStart={focusQuestion} />}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        <SetupCard
          profile={profile}
          fields={settings.fields}
          purpose={purpose}
          recipient={state.recipient}
          onChangePurpose={() => go('purpose')}
          onRelationshipChange={(relationship: Relationship) => changeFit({ profile: { ...profile, relationship } })}
          onRequestFromChange={(requestFrom: RequestFrom) => changeFit({ profile: { ...profile, requestFrom } })}
          onFieldChange={changeField}
          onToggleArticle={() => updateProfile(withOtherArticle(profile))}
          onRecipientChange={typeRecipient}
        />

        <MessageCard
          message={message}
          openerOn={profile.openerOn}
          signoffOn={profile.signoffOn}
          psOn={profile.psOn}
          locks={selection.locks}
          breaks={profile.lineBreaks}
          filled={filled}
          ownCounts={ownCounts}
          format={settings.format}
          fixedFormat={purpose.format !== undefined}
          onFormatChange={(format) => changeLimit({ format })}
          premium={profile.premium}
          onPremiumChange={(premium) => changeLimit({ premium })}
          characters={countCharacters(message.text)}
          limit={limit}
          notice={state.notice ?? copyBlocked ?? (repeated ? REPEATED_MESSAGE : null)}
          status={state.status}
          copied={copied}
          activePart={activePart}
          onActivePartChange={setActivePart}
          onShuffle={(part) =>
            shuffleParts([part], (picks) => {
              const line = pools[part].candidates.find((candidate) => candidate.key === picks[part])
              return `${PART_LABELS[part]}: ${line?.text ?? ''}`
            })
          }
          onToggleLock={toggleLock}
          onToggleBreak={toggleBreak}
          onTurnOn={turnOn}
          onOpenerOnChange={(openerOn) => updateProfile({ openerOn })}
          onSignoffOnChange={(signoffOn) => updateProfile({ signoffOn })}
          onPsOnChange={(psOn) => updateProfile({ psOn })}
          canUndo={earlier !== null}
          onUndo={undo}
          onShuffleAll={shuffleAll}
          onCopy={copy}
          canMoveOn={canMoveOn}
          clearsDetails={clearsDetails(purpose, state.messageFields)}
          onNextPerson={startNextPerson}
          sharePrompt={
            <SharePrompt
              shown={share.shown}
              onClose={() => {
                share.send('close')
                // The button that was clicked is gone, so the keyboard goes to the top of the card
                document.getElementById('your-message')?.focus({ preventScroll: true })
              }}
            />
          }
          openPart={openPart}
          onOpenPartChange={setOpenPart}
          onShowPanel={showPanel}
          renderPanel={(part) => {
            const lengthIf = (key: string) => messageLength(context, { ...selection.picks, [part]: key })
            const usageOf = (key: string) =>
              lineUse(
                sent.messages,
                part,
                writtenLine(part, key, { ownLines, signoffLines, psLines }) ?? '',
                purpose.id,
              )
            if (part === 'ps' || part === 'signoff') {
              const isPs = part === 'ps'
              const lines = isPs ? psLines : signoffLines
              const setLines = (next: PsLine[]) =>
                setState(change(state, isPs ? { psLines: next } : { signoffLines: next }))
              return (
                <SimpleLinesPanel
                  key={`${part}-${linesVersion}`}
                  noun={isPs ? 'P.S.' : 'sign-off'}
                  heading={isPs ? 'Your P.S. lines' : 'Your own sign-offs'}
                  placeholder={isPs ? PS_EXAMPLES[0] : 'Write your own, such as “Warmly,”'}
                  introOn={
                    isPs
                      ? 'The app has no P.S. lines of its own, because a fun fact only works if it’s yours. Short, true, specific and easy to reply to is what works. Saved in this browser.'
                      : profile.fields.signature.trim()
                        ? 'Goes above your name. Saved in this browser.'
                        : 'Goes above your name. Add your name in the card above to use a sign-off. Saved in this browser.'
                  }
                  introOff={
                    isPs
                      ? 'Switch the P.S. on to put one in the message. The app has no P.S. lines of its own, because a fun fact only works if it’s yours. Saved in this browser.'
                      : 'Switch the sign-off on to put one above your name, which you add in the card above. Saved in this browser.'
                  }
                  examples={isPs ? PS_EXAMPLES : undefined}
                  on={isPs ? profile.psOn : profile.signoffOn}
                  pool={pools[part]}
                  lines={lines}
                  pickedKey={selection.picks[part]}
                  limit={limit}
                  lengthIf={lengthIf}
                  usageOf={usageOf}
                  onPick={(key) => pickLine(part, key)}
                  hiding={isPs ? undefined : hidingFor(part)}
                  // The same lines for every purpose
                  {...draftAt(part)}
                  onAdd={(text) => {
                    const problem = isPs ? null : newSignoffProblem(text, lines, hiddenLines)
                    if (!problem) setLines([...lines, { id: newId(isPs ? 'ps' : 'so'), text: text.trim() }])
                    return problem
                  }}
                  repeatOf={(line) => (isPs ? null : signoffRepeatOf(line, lines, hiddenLines))}
                  onEdit={(id, text) => setLines(lines.map((line) => (line.id === id ? { ...line, text } : line)))}
                  onOnlyWhenChosenChange={isPs ? setOnlyWhenChosen : undefined}
                  onRemove={(id) => setLines(lines.filter((line) => line.id !== id))}
                  onRestore={(line, beforeId) => setLines(restoreLine(lines, line, beforeId))}
                />
              )
            }
            const editKey = (key: string) => `${purpose.id}/${part}/${key}`
            const ownLine = (key: string) => ownLines.find((line) => `own:${line.id}` === key)
            // The key of a built-in line is the line as it is written
            const written = (key: string) => ownLine(key)?.text ?? key
            return (
              <PartPanel
                key={`${part}-${linesVersion}`}
                part={part}
                on={part !== 'opener' || profile.openerOn}
                pool={pools[part]}
                pickedKey={selection.picks[part]}
                limit={limit}
                lengthIf={lengthIf}
                usageOf={usageOf}
                purpose={purpose}
                relationship={profile.relationship}
                requestFrom={profile.requestFrom}
                ownLines={ownLines}
                onPick={(key) => pickLine(part, key)}
                editing={{
                  startOf: (key) => editableText(written(key), settings),
                  read: (key, text) => readCopy(written(key), text, settings),
                  problemWith: (key, text) => {
                    const line = ownLine(key)
                    return line ? editProblem(line, text, settings) : copyProblem(part, text, settings)
                  },
                  save: (key, text) => {
                    const line = ownLine(key)
                    if (!line) return saveCopy(part, key, text)
                    saveOwn(part, line, text)
                    return null
                  },
                  draftOf: (key) => drafts[editKey(key)]?.text,
                  onDraft: (key, text) => setDraft(editKey(key), text === null ? undefined : { text }),
                }}
                {...draftAt(`${purpose.id}/${part}`)}
                hiding={hidingFor(part)}
                {...ownHandlers}
              />
            )
          }}
        />

        <BatchCard
          names={state.names}
          rows={state.batch}
          messageOf={(row) => rowMessage(row, context)}
          isRepeat={(row) => repeatsRecent(row, context)}
          different={countDifferent(state.batch, pools)}
          limit={limit}
          missing={
            missingPart
              ? {
                  note: pools[missingPart].note,
                  field: pools[missingPart].field,
                  onShow: pools[missingPart].opensPanel ? () => showPanel(missingPart) : undefined,
                }
              : null
          }
          leavesOutPs={pools.ps.candidates.some((candidate) => candidate.onlyWhenChosen)}
          notice={state.batchNotice}
          onNamesChange={(names) => setState({ ...state, names, batchNotice: null, status: '' })}
          onMake={makeMessages}
          onGreetingChange={greetFor}
          onShuffle={shuffleFor}
          onCopy={copyFor}
        />

        <SentCard key={linesVersion} messages={sent.messages} onUpdate={sent.update} />
      </div>

      <SavedSetup
        getSnapshot={snapshot}
        getPrompt={prompt}
        onSaveFile={saveFile}
        onLoad={loadSnapshot}
        link={linkTo(window.location.origin + import.meta.env.BASE_URL, purpose, profile.relationship, settings.format)}
        counts={resetCounts({
          profile,
          psLines,
          signoffLines,
          ownLines,
          hiddenLines,
          sentMessages: sent.messages,
        })}
        onDelete={deleteSaved}
      />
    </div>
  )
}
