import { Pencil } from 'lucide-react'
import { type FieldId, type Fields, type Purpose, RELATIONSHIPS, type Relationship } from '../content'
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
  onFieldChange: (field: FieldId, value: string) => void
  onToggleArticle: () => void
  onRecipientChange: (name: string) => void
  className?: string
}

// Every answer in one place, for changing one of them after the first-visit questions
export function SetupCard({
  profile,
  fields,
  purpose,
  recipient,
  onChangePurpose,
  onRelationshipChange,
  onFieldChange,
  onToggleArticle,
  onRecipientChange,
  className,
}: SetupCardProps) {
  return (
    <Card className={className}>
      <CardHeader>
        {/* The purpose is the heading: it says what is being set up, and the pencil changes it */}
        <div className="flex items-center justify-between gap-4">
          <CardTitle>
            <h2 className="text-lg">{purpose.label}</h2>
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
      {/* Full width: the questions on the left, the details on the right */}
      <CardContent className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-x-10">
        <div className="space-y-6">
          <RecipientField value={recipient} onChange={onRecipientChange} />

          {!purpose.relationship && (
            <div className="space-y-2">
              <p id="relationship-label" className="text-sm font-medium">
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
        </div>

        <fieldset className="min-w-0 space-y-4 md:self-start">
          <legend className="sr-only">Details</legend>
          <DetailsFields
            profile={profile}
            fields={fields}
            purpose={purpose}
            onFieldChange={onFieldChange}
            onToggleArticle={onToggleArticle}
          />
        </fieldset>
      </CardContent>
    </Card>
  )
}
