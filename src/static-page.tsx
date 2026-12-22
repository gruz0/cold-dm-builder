import { GuidedStep } from './components/guided-step'
import { HomeAbout } from './components/home-about'
import { ExampleCard, HOME_COLUMNS } from './components/home-example'
import { PageExamples } from './components/page-examples'
import { PageHeader } from './components/page-header'
import { PageLines } from './components/page-lines'
import { PurposeLinks } from './components/purpose-links'
import { EMPTY_MESSAGE_FIELDS, PURPOSES } from './content'
import { FIRST_EXAMPLE } from './lib/example'
import { firstStep, type Step } from './lib/steps'
import { DEFAULT_PROFILE } from './lib/storage'
import type { Page } from './pages'

const nothing = () => {}

// The first question, as the app will show it, so nothing moves when it starts. It cannot be used before that, so it
// is inert: a click or a name typed here would be lost. A link may have answered it, so then it only takes the room.
function FirstQuestion({ page, base }: { page: Page | null; base: string }) {
  const answered: Step[] = page?.purposeId ? ['purpose'] : []
  const purpose = PURPOSES.find(({ id }) => id === page?.purposeId) ?? PURPOSES[0]
  return (
    <div inert className="[.from-link_&]:invisible">
      <GuidedStep
        step={firstStep(purpose, answered)}
        takeFocus={false}
        profile={DEFAULT_PROFILE}
        fields={{ ...DEFAULT_PROFILE.fields, ...EMPTY_MESSAGE_FIELDS }}
        purpose={purpose}
        answered={answered}
        chosen={[]}
        recipient=""
        missing={[]}
        canCancel={false}
        onChoosePurpose={nothing}
        onChooseRelationship={nothing}
        onChooseRequestFrom={nothing}
        onRecipientChange={nothing}
        onFieldChange={nothing}
        onToggleArticle={nothing}
        onNext={nothing}
        onBack={null}
        onCancel={nothing}
        onFinish={nothing}
        example={null}
        requestsOnly={page?.purposeId === null}
        homeUrl={base}
      />
    </div>
  )
}

// What is in the HTML before the app starts, for search engines and slow connections. The app replaces it.
export function StaticPage({ page, base }: { page: Page | null; base: string }) {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="container mx-auto max-w-6xl flex-1 px-4 py-8 md:py-12">
        <div className="space-y-8">
          <PageHeader page={page} base={base} action={null} />
          {/* index.html adds "set-up" for someone who has answered the questions, who gets the builder instead, and
              "from-link" for someone with a link that fills it in, who gets only the builder on the home page */}
          {page ? (
            <div className="space-y-8 [.set-up_&]:hidden">
              <FirstQuestion page={page} base={base} />
              <PageExamples page={page} used={null} onUse={null} />
              {page.purposeId && <PageLines page={page} onStart={null} />}
            </div>
          ) : (
            <div className="space-y-8 [.from-link_&]:hidden [.set-up_&]:hidden">
              <div className={HOME_COLUMNS}>
                <FirstQuestion page={null} base={base} />
                <ExampleCard example={FIRST_EXAMPLE} action={null} used={false} onUse={null} />
              </div>
              <HomeAbout onStart={null} />
            </div>
          )}
        </div>
      </main>
      <footer className="container mx-auto max-w-6xl px-4 pb-8 text-sm">
        <div className="border-t pt-6">
          <PurposeLinks page={page} base={base} />
        </div>
      </footer>
    </div>
  )
}
