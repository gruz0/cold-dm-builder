import { type Random, type Selection, type ShuffleContext, shuffle, unlockedParts } from './builder'

interface NextPerson {
  selection: Selection
  // Why the lines are the same as before, or null when they are not, or when every part is locked on purpose
  notice: string | null
}

// Other lines for the next person, after copying a message for this one. The context still has this person's name: the
// next name is not known yet, and in a connection request theirs keeps room for one about as long.
export function nextPerson(context: ShuffleContext, random: Random = Math.random): NextPerson {
  const result = shuffle(unlockedParts(context.selection, context), context, random)
  return {
    selection: result.selection,
    notice: result.notice && `These are the same lines as before. ${result.notice}`,
  }
}
