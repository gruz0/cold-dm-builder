import { EMPTY_MESSAGE_FIELDS, type Fields, type MessageFieldId, type MessageFields } from '../content'
import {
  buildPools,
  composeMessage,
  countCharacters,
  EMPTY_SELECTION,
  effectiveRelationship,
  explainOwnLines,
  explainSignoffLines,
  type OwnLine,
  type PsLine,
  type Selection,
  type Settings,
} from './builder'
import {
  type LoadIssue,
  type Profile,
  parseProfile,
  readHiddenLines,
  readOwnLines,
  readProfileIssues,
  readPsLines,
  readSignoffLines,
} from './storage'

// A copy of everything that decides what the builder shows, so a problem can be reproduced somewhere else.
// The recipient's name is left out, and so is everything in MessageFields, such as who they are asked to introduce: none
// of it is ever saved, and a bug does not depend on it.
const APP = 'cold-dm-builder'
const VERSION = 1

const PARTS = ['opener', 'context', 'ask', 'signoff', 'ps'] as const

interface SnapshotState {
  profile: Profile
  psLines: PsLine[]
  signoffLines: PsLine[]
  ownLines: OwnLine[]
  hiddenLines: string[]
  selection: Selection
}

interface SnapshotInput extends SnapshotState {
  settings: Settings
}

// The part of a copy that a load reads back
function loadable({ profile, psLines, signoffLines, ownLines, hiddenLines, selection }: SnapshotState) {
  return { app: APP, version: VERSION, profile, psLines, signoffLines, ownLines, hiddenLines, selection }
}

// The setup without the diagnosis, to hand to an AI that is asked to add to it
export function createSetup(state: SnapshotState): string {
  return JSON.stringify(loadable(state), null, 2)
}

// Shows which of the unsaved fields were filled in, without saying what with
function hiddenMessageFields(fields: Fields): MessageFields {
  const ids = Object.keys(EMPTY_MESSAGE_FIELDS) as MessageFieldId[]
  return Object.fromEntries(ids.map((id) => [id, fields[id].trim() ? `{${id}}` : ''])) as MessageFields
}

export function createSnapshot({ settings, ...state }: SnapshotInput): string {
  const { fields } = settings
  const pools = buildPools({ ...settings, fields: { ...fields, ...hiddenMessageFields(fields) } })
  // Composed here, without a name, so the recipient cannot end up in the copy by accident
  const message = composeMessage({
    name: '',
    signature: state.profile.fields.signature,
    openerOn: state.profile.openerOn,
    signoffOn: state.profile.signoffOn,
    psOn: state.profile.psOn,
    pools,
    picks: state.selection.picks,
    breaks: state.profile.lineBreaks,
  })
  return JSON.stringify(
    {
      ...loadable(state),
      // Read-only: what the builder made of the setup above. It is ignored when a setup is loaded.
      diagnostics: {
        relationshipUsed: effectiveRelationship(settings.purpose, settings.relationship),
        format: settings.format,
        messageWithoutName: message.text,
        characters: countCharacters(message.text),
        linesToPickFrom: Object.fromEntries(PARTS.map((part) => [part, pools[part].candidates.length])),
        ownLines: explainOwnLines(settings),
        signoffLines: explainSignoffLines(settings),
      },
    },
    null,
    2,
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseSelection(value: unknown): Selection {
  if (!isRecord(value)) return EMPTY_SELECTION
  const picks = isRecord(value.picks) ? value.picks : {}
  const locks = isRecord(value.locks) ? value.locks : {}
  return {
    picks: Object.fromEntries(
      PARTS.map((part) => [part, typeof picks[part] === 'string' ? picks[part] : null]),
    ) as Selection['picks'],
    locks: Object.fromEntries(PARTS.map((part) => [part, locks[part] === true])) as Selection['locks'],
  }
}

// What a load left out or kept with a problem, so it can be shown and sent back to whoever wrote the setup
export interface LoadedSnapshot extends SnapshotState {
  issues: LoadIssue[]
}

// An AI's answer is often pasted with the code fence around it
function unfence(text: string): string {
  return text
    .trim()
    .replace(/^```[a-z]*[ \t]*\n/i, '')
    .replace(/\n[ \t]*```$/, '')
}

// A list that is there but is not a list is ignored as a whole
function notAList(name: string, value: unknown): LoadIssue[] {
  return value === undefined || value === null || Array.isArray(value)
    ? []
    : [{ what: name, why: 'it must be a list, so all of it was ignored', skipped: true }]
}

export function parseSnapshot(text: string): LoadedSnapshot | { error: string } {
  let data: unknown
  try {
    data = JSON.parse(unfence(text))
  } catch {
    return { error: 'That is not valid JSON. Paste the whole setup, from the first { to the last }.' }
  }
  if (!isRecord(data) || data.app !== APP)
    return { error: 'That does not look like a setup copied from this app. Use “Copy setup” and paste all of it here.' }
  if (data.version !== VERSION)
    return {
      error: 'That setup comes from a different version of the app. Reload this page, then copy the setup again.',
    }
  if (!isRecord(data.profile))
    return { error: 'That setup has no details in it. Copy it again and paste all of it here.' }

  const ps = readPsLines(data.psLines, 'P.S. line')
  const hidden = readHiddenLines(data.hiddenLines)
  const signoff = readSignoffLines(data.signoffLines, hidden.lines)
  const own = readOwnLines(data.ownLines, hidden.lines)

  const profile = parseProfile(JSON.stringify(data.profile))

  return {
    profile,
    psLines: ps.lines,
    signoffLines: signoff.lines,
    ownLines: own.lines,
    hiddenLines: hidden.lines,
    selection: parseSelection(data.selection),
    issues: [
      ...readProfileIssues(data.profile, profile),
      ...notAList('ownLines', data.ownLines),
      ...own.issues,
      ...notAList('signoffLines', data.signoffLines),
      ...signoff.issues,
      ...notAList('psLines', data.psLines),
      ...ps.issues,
      ...notAList('hiddenLines', data.hiddenLines),
      ...hidden.issues,
    ],
  }
}

// The same report as text, to paste back to whoever wrote the setup
export function describeIssues(issues: LoadIssue[]): string {
  const lines = (skipped: boolean) =>
    issues.filter((issue) => issue.skipped === skipped).map((issue) => `- ${issue.what}: ${issue.why}.`)
  const left = lines(true)
  const kept = lines(false)
  return [
    ...(left.length > 0 ? ['Left out:', ...left] : []),
    ...(kept.length > 0 ? ['Loaded, but with a problem:', ...kept] : []),
  ].join('\n')
}
