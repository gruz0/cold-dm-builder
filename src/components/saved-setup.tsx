import { useState } from 'react'
import type { ResetChoice, ResetItem } from '../lib/reset'
import { AiSetup } from './ai-setup'
import { CopyLink } from './copy-link'
import { DangerZone } from './danger-zone'
import { type LoadResult, SetupLoader } from './setup-loader'
import { SetupSnapshot } from './setup-snapshot'

interface SavedSetupProps {
  // Both are built on demand, so they are always current
  getSnapshot: () => string
  getPrompt: () => string
  onLoad: (text: string) => LoadResult
  // Opens the builder with the same choices
  link: string
  counts: Record<ResetItem, number>
  onDelete: (choice: ResetChoice) => void
}

// Everything about what is saved, in one place: it is needed now and then, and never to write a message
export function SavedSetup({ getSnapshot, getPrompt, onLoad, link, counts, onDelete }: SavedSetupProps) {
  // Once opened it stays, so closing it does not lose a setup that was pasted
  const [opened, setOpened] = useState(false)

  return (
    <details
      className="rule-top"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true)
      }}
    >
      <summary className="label-caps cursor-pointer py-4">
        <h2 className="inline">Your saved setup</h2>
      </summary>
      {opened && (
        <div className="space-y-10 pb-4">
          <SetupSnapshot getSnapshot={getSnapshot} />
          <AiSetup getPrompt={getPrompt} />
          <section className="space-y-2" aria-labelledby="load-setup">
            <h3 id="load-setup" className="text-base font-semibold">
              Load a setup
            </h3>
            <SetupLoader
              label="Paste one you copied, or the one your AI gave you"
              hint="Loading replaces your details and choices, and all your own openers, context lines, asks, sign-off lines, P.S. lines and hidden lines. Anything the new setup leaves out is gone. To keep a way back, use “Copy setup” first."
              onLoad={onLoad}
            />
          </section>
          <CopyLink key={link} link={link} />
          <DangerZone counts={counts} onDelete={onDelete} />
        </div>
      )}
    </details>
  )
}
