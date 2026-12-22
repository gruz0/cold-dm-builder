// Puts plain text on the clipboard. Returns false when the browser refuses both ways.
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Not a secure page, or permission was refused: try the old way
  }

  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.style.position = 'fixed'
  field.style.opacity = '0'
  // An open dialog makes everything outside it unusable, this field too
  const place = document.querySelector('dialog[open]') ?? document.body
  place.appendChild(field)
  try {
    field.select()
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    place.removeChild(field)
  }
}
