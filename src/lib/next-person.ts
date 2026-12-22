import type { MessageFields } from '../content'
import { type Random, type Selection, type ShuffleContext, shuffle, unlockedParts } from './builder'

interface NextPerson {
  selection: Selection
  // Why the lines are the same as before, or null when they are not, or when every part is locked on purpose
  notice: string | null
}

// What stays of the unsaved details. People ask several contacts for the same intro, but every call is about something
// else, and what one person worked on with you must not end up in a message to someone who was not there.
export function detailsForNextPerson(fields: MessageFields): MessageFields {
  return { ...fields, topic: '', project: '', highlight: '' }
}

// Other lines for the next person, after copying a message for this one. The context still has this person's name: the
// next name is not known yet, and in a connection request theirs keeps room for one about as long.
export function nextPerson(context: ShuffleContext, random: Random = Math.random): NextPerson {
  const result = shuffle(unlockedParts(context.selection, context), context, random, { once: true })
  return {
    selection: result.selection,
    notice: result.notice && `These are the same lines as before. ${result.notice}`,
  }
}
