import { PageExamples } from './components/page-examples'
import { PageHeader } from './components/page-header'
import { PurposeLinks } from './components/purpose-links'
import type { PurposePage } from './pages'

// What is in the HTML before the app starts, for search engines and slow connections. The app replaces it.
export function StaticPage({ page, base }: { page: PurposePage | null; base: string }) {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="container mx-auto max-w-6xl flex-1 px-4 py-8 md:py-12">
        <div className="space-y-8">
          <PageHeader page={page} base={base} action={null} />
          {page && (
            // index.html adds "set-up" for someone who has answered the questions, who gets the builder instead
            <div className="space-y-8 [.set-up_&]:hidden">
              {/* About as high as the first question, so the examples stay where they are when it appears */}
              <div className="min-h-79 sm:min-h-74" />
              <PageExamples page={page} />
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
