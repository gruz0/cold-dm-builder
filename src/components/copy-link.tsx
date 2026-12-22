import { Check, Link } from 'lucide-react'
import { CopyStatus } from './copy-status'
import { Button } from './ui/button'
import { useCopy } from './use-copy'

// Give it the link as its key, so "copied" is never said about an earlier one
export function CopyLink({ link }: { link: string }) {
  const { result, justCopied, copy } = useCopy()

  return (
    <section className="space-y-2" aria-labelledby="share-choices">
      <h3 id="share-choices" className="text-base font-semibold">
        Share your choices
      </h3>
      <p className="text-muted-foreground max-w-md text-sm">
        The link opens the builder with the purpose, whether you’ve talked before, and the message type. Names and your
        details are not in it.
      </p>
      {/* Wraps for someone with large text on a narrow screen */}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-auto min-h-8 py-1 whitespace-normal"
        onClick={() => copy(link)}
      >
        {justCopied ? <Check /> : <Link />}
        Copy a link with these choices
      </Button>
      <CopyStatus
        result={result}
        copied="Link copied."
        failed={`Could not copy. Select the link and copy it yourself: ${link}`}
      />
    </section>
  )
}
