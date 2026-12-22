import { useEffect, useRef, useState } from 'react'
import { trackEvent } from '../analytics'
import {
  type FieldId,
  type Format,
  PS_EXAMPLES,
  PURPOSES,
  type Purpose,
  type PurposeId,
  type Relationship,
} from '../content'
import {
  buildPools,
  CONNECTION_REQUEST_LIMIT,
  composeMessage,
  countCharacters,
  EMPTY_SELECTION,
  effectiveFormat,
  isBreakable,
  messageLength,
  type OwnLine,
  PART_LABELS,
  type Part,
  type Pools,
  type PsLine,
  reconcile,
  type Selection,
  type Settings,
  type ShuffleContext,
  shuffle,
  toggleArticle,
  unlockedParts,
} from '../lib/builder'
import { copyText } from '../lib/clipboard'
import { restoreLine } from '../lib/lines'
import { setupPrompt } from '../lib/prompt'
import { applyReset, type ResetChoice, resetCounts } from '../lib/reset'
import { createSetup, createSnapshot, parseSnapshot } from '../lib/snapshot'
import { nextStep, previousStep, type Step } from '../lib/steps'
import {
  loadOwnLines,
  loadProfile,
  loadPsLines,
  loadSignoffLines,
  type Profile,
  saveOwnLines,
  saveProfile,
  savePsLines,
  saveSignoffLines,
} from '../lib/storage'
import { AiSetup } from './ai-setup'
import { DangerZone } from './danger-zone'
import { GuidedStep } from './guided-step'
import { MessageCard } from './message-card'
import type { OwnLinesHandlers } from './own-lines-editor'
import { PartPanel } from './part-panel'
import { SetupCard } from './setup-card'
import type { LoadResult } from './setup-loader'
import { SetupSnapshot } from './setup-snapshot'
import { SimpleLinesPanel } from './simple-lines-panel'

interface State {
  profile: Profile
  psLines: PsLine[]
  signoffLines: PsLine[]
  ownLines: OwnLine[]
  // Typed for each message and never saved
  recipient: string
  selection: Selection
  // Visible next to the counter: why a shuffle did nothing
  notice: string | null
  // For screen readers only
  status: string
  // The first-visit question being asked, or null once the builder itself is showing
  step: Step | null
}

interface Derived {
  purpose: Purpose
  settings: Settings
  pools: Pools
  context: ShuffleContext
}

function derive(state: State): Derived {
  const { profile, psLines, signoffLines, ownLines } = state
  const purpose = PURPOSES.find((candidate) => candidate.id === profile.purposeId) ?? PURPOSES[0]
  // What applies to this purpose. The saved choice is left alone for the other purposes.
  const format = effectiveFormat(purpose, profile.format)
  const settings: Settings = {
    purpose,
    relationship: profile.relationship,
    format,
    fields: profile.fields,
    articleOverride: profile.articleOverride,
    openerOn: profile.openerOn,
    psOn: profile.psOn,
    psLines,
    signoffOn: profile.signoffOn,
    signoffLines,
    ownLines,
  }
  const pools = buildPools(settings)
  const context: ShuffleContext = {
    selection: state.selection,
    pools,
    format,
    name: state.recipient,
    signature: profile.fields.signature,
    openerOn: profile.openerOn,
    signoffOn: profile.signoffOn,
    psOn: profile.psOn,
    breaks: profile.lineBreaks,
  }
  return { purpose, settings, pools, context }
}

function initialState(): State {
  const profile = loadProfile()
  const psLines = loadPsLines()
  const state: State = {
    profile,
    psLines,
    signoffLines: loadSignoffLines(),
    ownLines: loadOwnLines(),
    recipient: '',
    selection: EMPTY_SELECTION,
    notice: null,
    status: '',
    step: profile.setupDone ? null : 'name',
  }
  return { ...state, selection: reconcile(EMPTY_SELECTION, derive(state).pools) }
}

// Applies a change to the saved details or the P.S. lines, and keeps every pick that is still allowed
function change(
  state: State,
  changes: { profile?: Profile; psLines?: PsLine[]; signoffLines?: PsLine[]; ownLines?: OwnLine[] },
): State {
  const next = { ...state, ...changes, notice: null, status: '' }
  return { ...next, selection: reconcile(state.selection, derive(next).pools) }
}

function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function ColdDmBuilder() {
  const [state, setState] = useState(initialState)
  const [copied, setCopied] = useState(false)
  const [activePart, setActivePart] = useState<Part | null>(null)
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const generated = useRef(false)
  // Where the keyboard goes once the questions close, because the button that closed them is gone
  const focusNext = useRef<'your-message' | 'change-purpose' | null>(null)
  // Goes up when the saved lines are replaced or deleted, so an open panel forgets its drafts and its undo
  const [linesVersion, setLinesVersion] = useState(0)

  const { profile, psLines, signoffLines, ownLines, selection } = state
  const { purpose, settings, pools, context } = derive(state)
  const isRequest = settings.format === 'request'
  const compose = (picks: Selection['picks']) =>
    composeMessage({
      name: state.recipient,
      signature: profile.fields.signature,
      openerOn: profile.openerOn,
      signoffOn: profile.signoffOn,
      psOn: profile.psOn,
      pools,
      picks,
      breaks: profile.lineBreaks,
    })
  const message = compose(selection.picks)

  useEffect(() => saveProfile(profile), [profile])
  useEffect(() => savePsLines(psLines), [psLines])
  useEffect(() => saveSignoffLines(signoffLines), [signoffLines])
  useEffect(() => saveOwnLines(ownLines), [ownLines])
  useEffect(() => () => clearTimeout(copiedTimer.current), [])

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
    target?.scrollIntoView({ block: id === 'your-message' ? 'start' : 'nearest' })
  }, [state.step])

  function updateProfile(patch: Partial<Profile>) {
    setState(change(state, { profile: { ...profile, ...patch } }))
  }

  function changeFormat(format: Format) {
    const next = change(state, { profile: { ...profile, format } })
    if (format === 'request') {
      // Turning on the limit with a message that is over it: try other lines once
      const nextContext = derive(next).context
      if (messageLength(nextContext, next.selection.picks) > CONNECTION_REQUEST_LIMIT) {
        const result = shuffle(unlockedParts(next.selection, profile), nextContext)
        setState({ ...next, selection: result.selection, notice: result.notice })
        return
      }
    }
    setState(next)
  }

  function go(step: Step | null) {
    setState({ ...state, step, notice: null, status: '' })
  }

  function choosePurpose(id: PurposeId) {
    const chosen = PURPOSES.find((candidate) => candidate.id === id) ?? PURPOSES[0]
    const next = change(state, { profile: { ...profile, purposeId: id } })
    // Someone who is already set up only wanted another purpose; the rest of their answers stand
    if (profile.setupDone) focusNext.current = 'change-purpose'
    setState({ ...next, step: profile.setupDone ? null : nextStep('purpose', chosen) })
  }

  function chooseRelationship(relationship: Relationship) {
    const next = change(state, { profile: { ...profile, relationship } })
    setState({ ...next, step: state.step ? nextStep(state.step, purpose) : null })
  }

  function finishSetup() {
    focusNext.current = 'your-message'
    setState({ ...change(state, { profile: { ...profile, setupDone: true } }), step: null })
  }

  // Picking a line by hand locks the part, so shuffling does not take it away again
  function pickLine(part: Part, key: string) {
    setState({
      ...state,
      selection: {
        picks: { ...selection.picks, [part]: key },
        locks: { ...selection.locks, [part]: true },
      },
      notice: null,
      status: `${PART_LABELS[part]} chosen and locked.`,
    })
  }

  // A screen reader hears the new text: a fixed sentence would only be read out the first time
  function shuffleParts(targets: Part[], announce: (picks: Selection['picks']) => string) {
    const result = shuffle(targets, context)
    setState({
      ...state,
      selection: result.selection,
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

  function toggleLock(part: Part) {
    const locked = !selection.locks[part]
    setState({
      ...state,
      selection: { ...selection, locks: { ...selection.locks, [part]: locked } },
      notice: null,
      status: `${PART_LABELS[part]} ${locked ? 'locked' : 'unlocked'}.`,
    })
  }

  async function copy() {
    const copiedOk = await copyText(message.text)
    if (!copiedOk) {
      const notice = 'Could not copy. Select the message and copy it yourself.'
      setState((current) => ({ ...current, notice, status: '' }))
      return
    }
    trackEvent('message-copied')
    setCopied(true)
    setState((current) => ({ ...current, notice: null, status: 'Message copied.' }))
    clearTimeout(copiedTimer.current)
    copiedTimer.current = setTimeout(() => setCopied(false), 2000)
  }

  function toggleBreak(part: Part) {
    if (!isBreakable(part)) return
    updateProfile({ lineBreaks: { ...profile.lineBreaks, [part]: !profile.lineBreaks[part] } })
  }

  function snapshot() {
    return createSnapshot({ profile, psLines, signoffLines, ownLines, selection, settings, pools })
  }

  function prompt() {
    return setupPrompt(createSetup({ profile, psLines, signoffLines, ownLines, selection }))
  }

  // Replaces the saved details and lines with a pasted setup. Picks that no longer exist are picked again.
  function loadSnapshot(text: string): LoadResult {
    const parsed = parseSnapshot(text)
    if ('error' in parsed) return { error: parsed.error }
    const { issues, ...loaded } = parsed
    // A loaded setup is a finished one
    const profile = { ...loaded.profile, setupDone: true }
    // The panel it was pasted into says how it went
    const next: State = { ...state, ...loaded, profile, step: null, notice: null, status: '' }
    setLinesVersion(linesVersion + 1)
    setState({ ...next, selection: reconcile(loaded.selection, derive(next).pools) })
    return { issues }
  }

  // Deletes what the Danger zone was asked to. Choosing "choices" starts the first questions again.
  function deleteSaved(choice: ResetChoice) {
    const next = applyReset({ profile, psLines, signoffLines, ownLines }, choice)
    // Picks and locks go with the choices, and the recipient is not kept for a new start
    const base: State = choice.choices ? { ...state, selection: EMPTY_SELECTION, recipient: '' } : state
    const after = change(base, next)
    setLinesVersion(linesVersion + 1)
    setState({ ...after, step: next.profile.setupDone ? after.step : 'name', status: '' })
  }

  function changeField(field: FieldId, value: string) {
    updateProfile({ fields: { ...profile.fields, [field]: value } })
  }

  const filled = Object.fromEntries(
    Object.entries(pools).map(([part, pool]) => [part, pool.candidates.length > 0]),
  ) as Record<Part, boolean>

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
    onAdd: (part, relationship, text, dmOnly) =>
      setState(
        change(state, {
          ownLines: [
            ...ownLines,
            {
              id: newId('own'),
              purposeId: purpose.id,
              part,
              relationship,
              text: text.trim(),
              ...(dmOnly ? { dmOnly: true } : {}),
            },
          ],
        }),
      ),
    onEdit: (id, text) =>
      setState(change(state, { ownLines: ownLines.map((line) => (line.id === id ? { ...line, text } : line)) })),
    onToggleDmOnly: (id, dmOnly) =>
      setState(
        change(state, {
          ownLines: ownLines.map((line) => (line.id === id ? { ...line, dmOnly: dmOnly || undefined } : line)),
        }),
      ),
    onRemove: (id) => setState(change(state, { ownLines: ownLines.filter((line) => line.id !== id) })),
    onRestore: (line, beforeId) => setState(change(state, { ownLines: restoreLine(ownLines, line, beforeId) })),
  }

  if (state.step !== null) {
    const step = state.step
    // Someone changing the purpose later is not going back through the questions
    const previous = profile.setupDone ? null : previousStep(step, purpose)
    return (
      <GuidedStep
        step={step}
        profile={profile}
        purpose={purpose}
        recipient={state.recipient}
        canCancel={profile.setupDone}
        onChoosePurpose={choosePurpose}
        onChooseRelationship={chooseRelationship}
        onRecipientChange={(recipient) => setState({ ...state, recipient, notice: null, status: '' })}
        onFieldChange={changeField}
        onToggleArticle={() =>
          updateProfile({ articleOverride: toggleArticle(profile.fields.role, profile.articleOverride) })
        }
        onNext={() => go(nextStep(step, purpose))}
        onBack={previous ? () => go(previous) : null}
        onCancel={() => {
          focusNext.current = 'change-purpose'
          go(null)
        }}
        onFinish={finishSetup}
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        <SetupCard
          profile={profile}
          purpose={purpose}
          recipient={state.recipient}
          onChangePurpose={() => go('purpose')}
          onRelationshipChange={(relationship: Relationship) => updateProfile({ relationship })}
          onFieldChange={changeField}
          onToggleArticle={() =>
            updateProfile({ articleOverride: toggleArticle(profile.fields.role, profile.articleOverride) })
          }
          onRecipientChange={(recipient) => setState({ ...state, recipient, notice: null, status: '' })}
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
          onFormatChange={changeFormat}
          characters={countCharacters(message.text)}
          notice={state.notice}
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
          onOpenerOnChange={(openerOn) => updateProfile({ openerOn })}
          onSignoffOnChange={(signoffOn) => updateProfile({ signoffOn })}
          onPsOnChange={(psOn) => updateProfile({ psOn })}
          onShuffleAll={shuffleAll}
          onCopy={copy}
          renderPanel={(part) => {
            const lengthIf = (key: string) => messageLength(context, { ...selection.picks, [part]: key })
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
                  placeholder={isPs ? 'Write your own P.S. line' : 'Write your own, such as “Warmly,”'}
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
                  isRequest={isRequest}
                  lengthIf={lengthIf}
                  onPick={(key) => pickLine(part, key)}
                  onAdd={(text) => setLines([...lines, { id: newId(isPs ? 'ps' : 'so'), text: text.trim() }])}
                  onEdit={(id, text) => setLines(lines.map((line) => (line.id === id ? { ...line, text } : line)))}
                  onRemove={(id) => setLines(lines.filter((line) => line.id !== id))}
                  onRestore={(line, beforeId) => setLines(restoreLine(lines, line, beforeId))}
                />
              )
            }
            return (
              <PartPanel
                key={`${part}-${linesVersion}`}
                part={part}
                on={part !== 'opener' || profile.openerOn}
                pool={pools[part]}
                pickedKey={selection.picks[part]}
                isRequest={isRequest}
                lengthIf={lengthIf}
                purpose={purpose}
                relationship={profile.relationship}
                ownLines={ownLines}
                onPick={(key) => pickLine(part, key)}
                {...ownHandlers}
              />
            )
          }}
        />
      </div>

      <AiSetup getPrompt={prompt} onLoad={loadSnapshot} />

      <SetupSnapshot getSnapshot={snapshot} onLoad={loadSnapshot} />

      <DangerZone counts={resetCounts({ profile, psLines, signoffLines, ownLines })} onDelete={deleteSaved} />
    </div>
  )
}
