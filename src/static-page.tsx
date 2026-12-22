import { ExampleCard } from './components/home-example'
import { PageExamples } from './components/page-examples'
import { PageHeader } from './components/page-header'
import { PurposeLinks } from './components/purpose-links'
import { FIRST_EXAMPLE } from './lib/example'
import type { PurposePage } from './pages'

// What is in the HTML before the app starts, for search engines and slow connections. The app replaces it.
export function StaticPage({ page, base }: { page: PurposePage | null; base: string }) {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="container mx-auto max-w-6xl flex-1 px-4 py-8 md:py-12">
        <div className="space-y-8">
          <PageHeader page={page} base={base} action={null} />
          {/* index.html adds "set-up" for someone who has answered the questions, who gets the builder instead, and
              "from-link" for someone with a link that fills it in, who gets no example on the home page */}
          {page ? (
            <div className="space-y-8 [.set-up_&]:hidden">
              {/* About as high as the first question, so the examples stay where they are when it appears */}
              <div className="min-h-79 sm:min-h-74" />
              <PageExamples page={page} />
            </div>
          ) : (
            <div className="space-y-8 [.from-link_&]:hidden [.set-up_&]:hidden">
              <ExampleCard example={FIRST_EXAMPLE} action={null} />
              <div className="min-h-79 sm:min-h-74" />
            </div>
          )}
        </div>
      </main>
      <footer className="border-t px-4 py-6 text-center text-sm">
        <PurposeLinks page={page} base={base} />
      </footer>
    </div>
  )
}
