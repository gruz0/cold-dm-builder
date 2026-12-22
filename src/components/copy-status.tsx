// Says how copying went. Hidden from view while empty, not removed: a region that was not there is not read out.
export function CopyStatus({
  result,
  copied,
  failed,
}: {
  result: 'copied' | 'failed' | null
  copied: string
  failed: string
}) {
  return (
    <p role="status" className={result ? 'text-muted-foreground text-sm break-words' : 'sr-only'}>
      {result === 'copied' && copied}
      {result === 'failed' && failed}
    </p>
  )
}
