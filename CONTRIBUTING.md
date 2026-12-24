# Contributing to Cold DM Builder

Contributions should keep its central promise: short messages put together from ready-made lines that people make their own, with no AI in the app, calculated entirely in the browser.

## Prerequisites

- [Bun](https://bun.sh/) 1.4.2
- Google Chrome, only when regenerating the Open Graph images

## Local setup

```bash
bun install
bun run dev
```

## Project layout

| Path | Purpose |
| --- | --- |
| `src/content.ts` | The purposes and every line the builder picks from |
| `src/pages.ts` | The page of each purpose, and the one for connection requests: its address, title, description, heading, example messages and list of lines. Also the home page's intro, reasons to try it and questions |
| `src/static-page.tsx`, `src/build-pages.tsx`, `src/lib/page-html.ts` | The HTML of those pages and the sitemap. They run in Node, from the Vite plugin in `scripts/purpose-pages.ts` |
| `src/lib/builder.ts` | Placeholders, the lines allowed right now, composing the message, character counting, and shuffling away from the messages copied lately |
| `src/lib/example.ts` | The example messages on the home page and the purpose pages, made from the built-in lines, and what "Use this one" does with them |
| `src/lib/batch.ts` | A message for each of several people: reading the list of names, choosing how each person is greeted, and giving everyone a different mix of lines that fits and is not like the messages copied lately |
| `src/lib/storage.ts` | Saving the details, P.S. lines, sign-off lines, own lines, hidden lines and copied messages in `localStorage`, and the lines and locks of the message in this tab in `sessionStorage`, guarded for blocked storage |
| `src/lib/snapshot.ts` | The setup, as text for bug reports and for the user's AI, and as a file to keep: create it, parse it back, and explain why own lines are or aren't used |
| `src/lib/prompt.ts` | The prompt the user pastes into their AI: `public/SETUP.md`, the built-in lines from `content.ts` and their setup |
| `public/SETUP.md`, `public/AGENTS.md` | Served next to the app: how an AI writes a setup, and a short pointer to that for agents |
| `src/lib/suggest.ts`, `.github/ISSUE_TEMPLATE/suggest-a-line.yml` | The two ways behind "Suggest a line": the email with its questions, and the form on GitHub |
| `src/lib/download.ts` | Hand a file to the browser to save |
| `src/lib/clipboard.ts` | Copy to the clipboard, with a fallback |
| `src/lib/history.ts` | The Undo button: earlier messages, and which of them can still be used |
| `src/lib/set-aside.ts` | Lines that a switch or an emptied detail took out of the message, and putting them back |
| `src/lib/next-person.ts` | The Next person button: other lines, with room left for another name, and which unsaved details stay |
| `src/lib/link.ts` | Links that fill in the builder: read one, clear it from the address bar, and make one to share |
| `src/lib/sent.ts` | The copied messages: what is kept of each, which got a reply, how often a line was copied and answered, putting the ones from a saved file together with the ones here, and which ones a new message should not be like |
| `src/lib/share.ts` | When to ask, once, to pass the app on: after a copied message, once the person has left and come back |
| `src/lib/lines.ts` | Putting a deleted line back where it was |
| `src/lib/scroll.ts` | How far to scroll to the message after the last first-visit question, and keeping a button in place when the message above it gets longer or shorter |
| `src/lib/steps.ts` | The first-visit questions, in order, and which a purpose skips |
| `src/lib/step-history.ts` | The browser's Back and Forward buttons during the first-visit questions. The address never changes, and an entry holds only which question it is for |
| `src/components` | The page's cards and the stateful `cold-dm-builder.tsx`. `guided-step.tsx` is the first-visit questions, `saved-setup.tsx` is everything about what is saved: `setup-snapshot.tsx` (the file to keep and the copy to report a bug with), `ai-setup.tsx` (the prompt for the user's AI), `setup-loader.tsx` (the paste box and the file button), `copy-link.tsx` and `danger-zone.tsx`, which deletes what you tick (logic in `src/lib/reset.ts`). `part-panel.tsx`, `simple-lines-panel.tsx` (P.S. and sign-off) and `own-lines-editor.tsx` open under each part's "Choose"; `message-bar.tsx` keeps the count and "Copy" on a narrow screen while one is open; `batch-card.tsx` is the list for several people, and `sent-card.tsx` the list of copied messages |
| `src/components/ui` | Buttons, fields, cards and toggles (started from shadcn/ui and restyled), plus the segmented control |
| `src/styles.css` | Colours, fonts and the few shared styles (see [Design](#design)) |
| `src/analytics.ts` | Umami loader and the fixed event list |
| `src/theme.ts` | Light, dark and system theme handling |

## Project scripts

| Command | Purpose |
| --- | --- |
| `bun run build` | Type-check and create a production build |
| `bun run check` | Check formatting, lint rules, unused code, and dependencies |
| `bun run check:fix` | Apply safe Biome formatting and lint fixes |
| `bun run dev` | Start the Vite development server |
| `bun run format` | Format supported files with Biome |
| `bun run lint` | Run the Biome linter |
| `bun run preview` | Preview the production build locally (use `bunx vite preview --base /cold-dm-builder/` to match GitHub Pages) |
| `bun run test` | Run the test suite once |
| `bun run capture:og` | Recreate `public/og-image.png` and one image for each of the other pages in `public/og/` (1200×630) from the running app |

## Design

The look is called "Carbon copy": a typed letter. Keep new screens to it.

- **Rules, not boxes.** A section starts with a double rule (`rule-top`) and a `label-caps` heading. No rounded corners and no drop shadows.
- **Three fonts.** IBM Plex Sans (`font-sans`) for the interface, IBM Plex Mono for headings (`label-caps`), and Courier Prime (`font-typed`) for anything that is, or goes into, the message: the message itself, the lines and the fields. They are served with the app from the `@fontsource` packages imported in `src/styles.css`. Don't link a font service. Until they arrive, the text is shown in the "Fallback" fonts in `src/styles.css`, which are sized to match so that nothing moves. After changing a font, measure those numbers again.
- **One accent**, carbon blue (`primary`). The solid fill is for the main action only.
- **The message's parts** have a highlighter colour each (`part-*`), used under the text (`marker`) and on the part's row. The row's label says the same, for anyone who can't tell the colours apart.
- **A sheet of paper** (`sheet`) is only for a message or an example of one.
- **Colours** are variables in `src/styles.css`, one set for light and one for dark. Add a colour to both, and to the pairs in `src/styles.test.ts`, which checks text at 4.5:1 and field lines and focus rings at 3:1.

The home example reserves the height of the longest message it can make (`src/components/home-example.tsx`). After changing a font, a type size or a longer line, check at 320, 390 and 1024 px that shuffling the example doesn't change the size of its card. The built pages show the real first question, inactive until the app starts (`src/static-page.tsx`), so nothing moves when it does.

## Changing the lines

The value of this app is in the lines. They are all in [`src/content.ts`](src/content.ts), which is the source of truth.

- One sentence per line, written like something you would type in a chat. Read it out loud first.
- No "I hope this message finds you well", no "I'm reaching out because", no exclamation marks, emoji or arrows.
- Openers that mention time ("it's been a while") go in "talked before" only. Openers that say you've never spoken go in "never talked" only.
- An opener that assumes you're already connected ("we're connected here but…") must be marked `dmOnly`, because a connection request goes to someone you aren't connected to yet.
- In "Just connected", a line that only makes sense when they sent the request ("thanks for the invite"), or when you did ("thanks for accepting"), must be marked `requestFrom`. The others have to work either way.
- Keep lines short, around 110 characters at most. A connection request has 200 characters for the whole message (300 with LinkedIn Premium), so every purpose that allows one needs some short lines. `src/content.test.ts` checks that at least 30 mixes of opener, context and ask fit in 200, with the example details.

People without a development setup can [suggest a line](https://github.com/gruz0/cold-dm-builder/issues/new?template=suggest-a-line.yml) in a form, or by email from the app. The form repeats the names of the purposes, and the email repeats the form's confirmations, so change them together. `src/lib/suggest.test.ts` fails if you forget. Before using a line that came by email, check that the confirmations are still in it, because they can be deleted.

Hidden lines are saved by their text, so a line you reword comes back for anyone who hid it.

`src/content.test.ts` checks these rules. It also checks the table of message counts in `README.md`, so update the table when you add or remove a line, and the number in the home page's questions (`src/pages.ts`).

`public/SETUP.md` repeats the writing rules, the purposes and the setup format for a user's AI. Change it with them. `src/lib/prompt.test.ts` checks that its example loads and that every purpose and placeholder is listed, but not the wording.

## The page of each purpose

`src/pages.ts` has one entry for every purpose. The build writes `dist/<slug>/index.html` for each from `index.html`, with its own title, description, address and preview image, and the heading, examples, lines and links in the HTML, so they can be read without JavaScript. It also writes `sitemap.xml`. `bun run dev` serves the same pages.

- Never change a slug that has been released. People have shared it, and GitHub Pages has no redirects.
- Examples are built-in lines, copied exactly. When you reword a line in `src/content.ts` that is used in one, change it here too. `src/pages.test.ts` fails if you forget.
- The list of every line comes from `src/content.ts`, filled in with the details that the form shows as placeholders, so there is nothing to change here when a line changes.
- `REQUEST_PAGE` is the page for connection requests, about the message type and not a purpose, so its `purposeId` is `null`. It needs two examples for every purpose that can be a connection request, and each has to fit in 200 characters. `src/pages.test.ts` checks both.
- After adding a purpose or changing a heading, run `bun run capture:og` and look at the images.
- `PageHeader`, `GuidedStep`, `ExampleCard`, `PageExamples`, `PageLines`, `HomeAbout` and `PurposeLinks` are also rendered in Node, so they can't use the browser or `import.meta.env`.

## Favicons

`public/favicon.svg` is the source. The `.ico`, the PNG icons and `manifest.webmanifest` next to it are generated from it: do not edit them by hand. After changing the SVG, run this from the [`faviconka`](https://github.com/gruz0/faviconka) repo (a sibling of this one) and look at the result:

```bash
bun run faviconka <path to this repo>/public/favicon.svg --base '%BASE_URL%'
```

## Before submitting a change

```bash
bun run check
bun run test
bun run build
```

Add or update tests when placeholder filling, counting or shuffling changes. Keep dependencies pinned to exact versions and commit `bun.lock` when dependency resolution changes.

## Reproducing a bug

Ask for the setup from "Your saved setup" at the bottom of the page (**Copy setup**). Paste it under "Load a setup" there to get the same details, lines, picks and locks. Its `diagnostics` section says why each own line is or isn't picked. It never includes the recipient's name, and it is only copied when the person presses the button. Don't ask for the saved file instead: it has their copied messages, and no `diagnostics`.

## Product and privacy conventions

- Keep everything in the browser. No backend, no accounts, no AI or API calls.
- Never save a recipient's name, including the list for several people, who they are asked to introduce and why, what was talked about in a call, or what someone worked on with them. Details like that are `MessageFieldId` in `src/content.ts`, which keeps them out of the saved profile. Saved data goes in `localStorage` under the `cold-dm-builder:` prefix, and every read and write is wrapped in try/catch. The message in the tab goes in `sessionStorage`, as the lines are written, with whether it was copied but never for whom.
- Copied messages are saved with their lines as written, placeholders and all, never the finished text, because that has names in it. They stay out of the copied setup, which goes to AIs and into bug reports. Only the setup saved as a file has them, for a backup. Counts are shown as counts: no percentages and no "best line", because one person's messages are a small sample.
- Links carry their values after the `#`, never after a `?`, because a recipient's name must not reach a server. `takeLink()` clears them and has to run before `initAnalytics()` in `src/main.tsx`. A link must not set saved details, because anyone can make one.
- "Suggest a line" opens an empty form or an email with only the questions. Don't fill them in from the app: what someone typed would leave the browser.
- Choosing another purpose on a purpose's page, or a direct message on the page for connection requests, goes to the home page's address, not to a page about the new choice. Analytics reports the address, and what someone picks is not its business.
- Analytics events are fixed names with no properties (`example-used`, `message-generated`, `message-copied`, `share-link-copied`). Never send message text, names or saved fields.
- Don't claim reply rates or results, and don't state other LinkedIn limits: they change and can't be checked here.

## Deployment

Pull requests targeting `master` run the quality checks in `.github/workflows/ci.yml`. Merges to `master` update the Release Please pull request. Merging it creates a version tag and GitHub release, then builds and deploys that exact release to GitHub Pages at `https://gruz0.github.io/cold-dm-builder/`.

Release Please uses Conventional Commit prefixes: `fix:` is a patch, `feat:` a minor, and `!` or a `BREAKING CHANGE:` footer a major release.

This repository needs its own `RELEASE_PLEASE_TOKEN` secret (a token created in the owner's GitHub profile), so that release pull requests trigger CI. The workflow falls back to `GITHUB_TOKEN` without it. A manual run can rebuild and redeploy an existing `vMAJOR.MINOR.PATCH` tag.
