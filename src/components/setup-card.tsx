import { Pencil } from 'lucide-react'
import { useState } from 'react'
import {
  type FieldId,
  type Fields,
  isMessageField,
  type Purpose,
  RELATIONSHIPS,
  REQUEST_FROM,
  type Relationship,
  type RequestFrom,
} from '../content'
import type { Profile } from '../lib/storage'
import { DetailsFields, RecipientField } from './setup-fields'
import { Button } from './ui/button'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { SegmentedControl } from './ui/segmented-control'

interface SetupCardProps {
  profile: Profile
  fields: Fields
  purpose: Purpose
  recipient: string
  onChangePurpose: () => void
  onRelationshipChange: (relationship: Relationship) => void
  onRequestFromChange: (requestFrom: RequestFrom) => void
  onFieldChange: (field: FieldId, value: string) => void
  onToggleArticle: () => void
  onRecipientChange: (name: string) => void
  className?: string
}

const COLUMNS = 'grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-x-10'

// Every answer in one place, for changing one of them after the first-visit questions. What changes with each message is
// in view. What is saved is filled in once, so it folds away into one line.
export function SetupCard({
  profile,
  fields,
  purpose,
  recipient,
  onChangePurpose,
  onRelationshipChange,
  onRequestFromChange,
  onFieldChange,
  onToggleArticle,
  onRecipientChange,
  className,
}: SetupCardProps) {
  const perMessage = purpose.fields.filter(({ id }) => isMessageField(id))
  const saved = purpose.fields.filter(({ id }) => !isMessageField(id))
  const values = saved.map(({ id }) => fields[id].trim()).filter(Boolean)
  // Open while something the lines need is missing. The name is optional, and the message has a note that leads to it.
  const [open, setOpen] = useState(() => saved.some(({ id }) => id !== 'signature' && !fields[id].trim()))

  return (
    <Card className={className}>
      <CardHeader>
        {/* The purpose is the heading: it says what is being set up, and the pencil changes it */}
        <div className="flex min-w-0 items-center gap-2">
          <CardTitle>
            <h2>{purpose.label}</h2>
          </CardTitle>
          <Button
            id="change-purpose"
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={`Change purpose (now: ${purpose.label})`}
            title="Change purpose"
            onClick={onChangePurpose}
          >
            <Pencil />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className={COLUMNS}>
          <RecipientField value={recipient} onChange={onRecipientChange} />

          {!purpose.relationship && (
            <div className="space-y-2">
              <p id="relationship-label" className="text-sm leading-snug font-semibold">
                Have you talked before?
              </p>
              <SegmentedControl
                labelledBy="relationship-label"
                value={profile.relationship}
                options={RELATIONSHIPS}
                onValueChange={onRelationshipChange}
              />
            </div>
          )}

          {purpose.asksRequestFrom && (
            <div className="space-y-2">
              <p id="request-from-label" className="text-sm leading-snug font-semibold">
                Who sent the connection request?
              </p>
              <SegmentedControl
                labelledBy="request-from-label"
                value={profile.requestFrom}
                options={REQUEST_FROM}
                onValueChange={onRequestFromChange}
                // The labels are short, so all three fit side by side on a phone
                className="grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))]"
              />
            </div>
          )}

          {/* Each field takes a place in the columns */}
          <DetailsFields
            profile={profile}
            fields={fields}
            specs={perMessage}
            onFieldChange={onFieldChange}
            onToggleArticle={onToggleArticle}
            className="contents"
          />
        </div>

        <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
          <summary className="focus-visible:ring-ring cursor-pointer py-2 text-sm break-words focus-visible:outline-hidden focus-visible:ring-[3px]">
            <span className="font-semibold">Your details</span>
            {!open && (
              <>
                {' '}
                <span className={values.length > 0 ? 'font-typed mx-1 text-base' : 'text-muted-foreground mx-1'}>
                  {values.join(' · ') || 'None yet'}
                </span>{' '}
                <span className="underline underline-offset-2">{values.length > 0 ? 'Edit' : 'Add'}</span>
              </>
            )}
          </summary>
          <fieldset className="min-w-0 pt-2 pb-2">
            <legend className="sr-only">Your details</legend>
            <DetailsFields
              profile={profile}
              fields={fields}
              specs={saved}
              onFieldChange={onFieldChange}
              onToggleArticle={onToggleArticle}
              className={COLUMNS}
            />
          </fieldset>
        </details>
      </CardContent>
    </Card>
  )
}
