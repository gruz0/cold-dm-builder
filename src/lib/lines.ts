// Puts a deleted line back where it was: before the line that followed it, or at the end when that one is gone too.
// A line that is already there is left alone.
export function restoreLine<L extends { id: string }>(lines: L[], line: L, beforeId: string | null): L[] {
  if (lines.some((candidate) => candidate.id === line.id)) return lines
  const index = lines.findIndex((candidate) => candidate.id === beforeId)
  return index < 0 ? [...lines, line] : [...lines.slice(0, index), line, ...lines.slice(index)]
}
