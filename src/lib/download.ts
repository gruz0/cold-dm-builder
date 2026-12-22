// Hands text to the browser to save as a file. Nothing says whether it was saved: the browser may ask where, or refuse.
export function downloadText(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Not at once: Safari may still be reading it
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
