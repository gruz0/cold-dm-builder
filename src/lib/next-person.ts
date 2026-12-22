import { isMessageField, type MessageFields, type Purpose } from '../content'
import {
  type Random,
  reconcile,
  type Selection,
  type ShuffleContext,
  shuffle,
  unlockedParts,
  withoutChosenLines,
} from './builder'

interface NextPerson {
  selection: Selection
  // Why the lines are the same as before, or null when they are not, or when every part is locked on purpose
  notice: string | null
  // Whether a P.S. that was chosen for the last person was taken out, even when it was locked
  droppedPs: boolean
}

// What stays of the unsaved details. People ask several contacts for the same intro, but every call is about something
// else, and what one person worked on with you must not end up in a message to someone who was not there.
export function detailsForNextPerson(fields: MessageFields): MessageFields {
  return { ...fields, topic: '', project: '', highlight: '' }
}

// Whether moving on clears something they typed, so it can be said. Details of another purpose are not on the screen.
export function clearsDetails(purpose: Purpose, fields: MessageFields): boolean {
  const kept = detailsForNextPerson(fields)
  return purpose.fields.some(({ id }) => isMessageField(id) && fields[id].trim() !== '' && kept[id] === '')
}

// Other lines for the next person, after copying a message for this one. The context still has this person's name: the
// next name is not known yet, and in a connection request theirs keeps room for one about as long.
export function nextPerson(context: ShuffleContext, random: Random = Math.random): NextPerson {
  const others = withoutChosenLines(context.selection, context.pools)
  const selection = others ? reconcile(others, context.pools, random) : context.selection
  const result = shuffle(unlockedParts(selection, context), { ...context, selection }, random, { once: true })
  return {
    selection: result.selection,
    // Another P.S., or none, is not the same as before
    notice: others ? null : result.notice && `These are the same lines as before. ${result.notice}`,
    droppedPs: others !== null,
  }
}

// What to say about the P.S. that was taken out
export function droppedPsNotice({ selection }: NextPerson): string {
  return selection.picks.ps
    ? 'The P.S. you chose was only for the last person, so it was replaced.'
    : 'The P.S. you chose was only for the last person, so it was taken out.'
}
