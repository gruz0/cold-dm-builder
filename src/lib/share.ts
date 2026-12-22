// The line that asks to pass the app on, shown once. Its button puts a link on the clipboard, where the copied message
// is, so it waits until the person has left the page and come back: by then they have probably pasted the message.
export type ShareState =
  // Nothing copied yet
  | 'idle'
  // A message is on the clipboard, and they are still here
  | 'copied'
  // They left with it
  | 'away'
  | 'shown'
  // Shown before, so never again
  | 'done'

export type ShareEvent =
  | 'copy'
  // A message in the list for several people. It does not lead to the question, but it is on the clipboard too.
  | 'copy-in-list'
  | 'leave'
  | 'return'
  | 'close'

const NEXT: Record<ShareState, Partial<Record<ShareEvent, ShareState>>> = {
  idle: { copy: 'copied' },
  copied: { leave: 'away' },
  // Copied again before the question came up, so there is a new message to paste first
  away: { return: 'shown', copy: 'copied', 'copy-in-list': 'copied' },
  // The link must not replace a message that was only just copied
  shown: { close: 'done', copy: 'done', 'copy-in-list': 'done' },
  done: {},
}

export function nextShareState(state: ShareState, event: ShareEvent): ShareState {
  return NEXT[state][event] ?? state
}
