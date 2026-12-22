# Cold DM Builder

Short LinkedIn messages and connection requests, put together from ready-made lines, with no AI in the app. Pick what the message is for, whether you've talked before, and fill in your details once. Then shuffle until it sounds like you, and copy it.

[Open the builder](https://gruz0.github.io/cold-dm-builder/) · [View the source](https://github.com/gruz0/cold-dm-builder)

![Cold DM Builder showing a short LinkedIn message, with controls to shuffle, lock and choose each part](public/og-image.png)

## Why it exists

While job hunting I wrote short messages to founders, CEOs and CTOs, including people already in my connections whom I had never talked to, or hadn't talked to in years. After many rounds of rewriting, what worked was:

- three sentences at most: an opener, one line of context and one ask, then a sign-off and an optional P.S.
- a plain ask, not clever wording
- an opener that matches the relationship: "it's been a while" is wrong for a stranger, and "we've never spoken" is wrong for an old colleague
- variety, because the same text sent to 30 people gets recognised as a template

Most "LinkedIn message generators" are AI wrappers, and their output reads like AI. This one has no AI in it: it picks from a fixed list of lines, and you mix them and change them to sound like you. The lines are in [`src/content.ts`](src/content.ts).

## How many messages it can make

The built-in lines make **2,142 different direct messages**, counting every mix of opener, context and ask:

| Purpose | Never talked | Talked before |
| --- | ---: | ---: |
| Looking for a role | 648 | 378 |
| Hiring | 100 | 80 |
| Reconnecting | – | 80 |
| Offering services | 144 | 96 |
| Following up | 60 | – |
| Just connected | 36 | – |
| Asking for an intro | 240 | 160 |
| Thanks after a call | – | 120 |

That's before the sign-offs, your own lines and your P.S. A connection request has fewer, because lines that assume you're already connected are left out and the whole message has to fit in 200 characters, or 300 with LinkedIn Premium.

## What it does

- Eight purposes: looking for a role, hiring, reconnecting, offering services (for freelancers and consultants), following up on a message that got no reply, saying hello to someone you've just connected with, asking for an intro to someone they may know, and saying thanks after a call or a job interview. A first visit asks one question at a time (purpose, talked before, the recipient's name, your details) and then shows the builder. Reconnecting, following up, just connected and thanks after a call skip "talked before". Your own name comes last, with the details, and goes under your sign-off. Reconnecting and following up need nothing else from you. After that, the card is headed by the purpose, and the pencil next to it asks the first question again. The details that are saved fold into one line, with "Edit", once they're filled in. What changes with each message stays in view
- An example message on the home page, beside the first question of a first visit, or below it on a small screen. Shuffle shows one for another purpose, made from the built-in lines with made-up names and details. "Use this one" answers the purpose and "talked before", asks for the rest, and then shows that message with your details in it. It's gone once the questions are answered, and a link that fills in the builder skips it
- A page for each purpose, such as [`/hiring/`](https://gruz0.github.io/cold-dm-builder/hiring/), with two example messages, each with "Use this one", every built-in line it can use, and that purpose already chosen (see [A page for each purpose](#a-page-for-each-purpose))
- A page for connection requests, [`/connection-request/`](https://gruz0.github.io/cold-dm-builder/connection-request/), with ten examples that fit in 200 characters and the message type already chosen (see [A page for connection requests](#a-page-for-connection-requests))
- Never talked or talked before, which decides which openers can be picked (reconnecting and thanks after a call always mean talked before, and following up and just connected have their own openers)
- Direct message or connection request, chosen with the toggle beside the character count. A connection request is held to 200 characters, the limit on LinkedIn's help page, counted live including the name, the P.S. and the sign-off. "I have LinkedIn Premium" under the count raises it to 300, the limit LinkedIn's own form shows with Premium, and is remembered. Shuffling only picks lines that keep it within the limit, and openers that assume you're already connected are left out. Following up, just connected and thanks after a call are direct messages only, so they have no toggle
- Shuffle one part (opener, context, ask, sign-off, P.S.) or all of them, and lock a part to keep it. The crossed arrows shuffle that part and the padlock locks it, with a key above the rows. Shuffling stays away from the last 10 messages you copied for the same purpose: it doesn't make the same opener, context and ask again while there is another mix, and prefers messages with at most one of those lines in common. If you end up with one anyway, for example with locked parts, a note says so. "Choose" opens the part's panel, where a switch leaves an empty line before the opener, context or ask, if the message reads better broken up
- Back returns to the message before the last shuffle, up to 20 steps. Locked parts stay as they are, and in a connection request it skips messages over the limit. The steps are forgotten when you reload the page or change the purpose
- The opener, sign-off and P.S. each have an on/off switch at the top of their panel. A part that is off is dimmed and marked "Off" in its row, with a button to turn it on. The opener can be switched off for a shorter message. The greeting then stands on its own line ("Hi Sarah," and an empty line), because the context and ask start with a capital letter
- Asking for an intro has two details of its own: who you want to meet, and what you want to talk to them about. They're typed for each message and never saved, and they're left out of the setup and the AI prompt you can copy
- Thanks after a call has one optional detail of its own: what you talked about. It's treated the same way, and "Next person" clears it, because the next call was about something else
- `a` or `an` guessed from the role, with a button to fix it (for "a UX designer" or "an MBA intern")
- A sign-off row between the ask and the P.S., with a few closings ("Best regards,", "Best,", "Thanks," and more) and your own, picked, shuffled and locked like the other parts. Your name goes on the line under it. Without a name, the preview shows a note instead of a lone closing, and nothing of it is copied. Switch the sign-off off to leave just the name
- Your own P.S. lines, under "Choose" on the P.S. row, where you can also write, edit and delete them. Click one to use it, like the other parts. The app ships none, because a fun fact only works if it's yours
- "Choose" on each row opens every line you can use, built-in and your own, so you can click one instead of shuffling (picking locks that part). Lines that need a detail you haven't entered, or that are for direct messages only, are listed greyed out with the reason
- A pencil next to each built-in opener, context line and ask edits a copy of it. Saving puts the copy in your own lines, for the same relationship and message type as the original, and uses it in the message, locked. The original stays in the list, with a button beside the note to hide it. An edit you haven't saved, or a new line you haven't added, is still there after you close the panel, until you reload the page. A copy that reads the same as a line you already have isn't saved
- A line of your own that repeats a built-in line, or another of yours, isn't used, because it would be picked twice as often. Capitals, spaces and the kind of apostrophe don't make it another line. "Add" says so instead of saving it, and one that is already saved gets a note beside it. If you hid the built-in line, your copy of it stays out too. It only counts for the same purpose and relationship, so the same words can be used elsewhere. Sign-offs work the same way
- Your own openers, context lines and asks, for each purpose, written in the same panel. They're picked together with the built-in ones, and can use placeholders like `{a:role}` for your details. An opener can be marked "direct messages only" if it assumes you're already connected. Deleting one of your own lines (or a sign-off or P.S. line) can be undone until you delete another or close the panel. The built-in lines themselves can't be changed, because they live in the source, but you can edit a copy or hide one
- "Suggest a line", in the footer, under the lines on a purpose's page and under your own lines, is for sending in a line you wrote, by email or in a form on GitHub. The form needs a GitHub account, and what you send there is public. The email starts with the form's questions. Both are the same for everyone, so nothing you typed in the app goes with them
- "Hide this line", under the pencil of a built-in line, hides one you would never send. Sign-offs and greyed-out lines have a crossed-out eye instead. It's never picked again, for any purpose that has it, or for anyone in "Several people at once". If it was in the message, another line takes its place. "Undo" appears where the line was, until you hide another or close the panel. Hidden lines are listed at the bottom of the panel, each with "Show again". When every line of a part is hidden, a note in the message says so and opens that panel. "Use this one" on an example brings back the hidden lines in it
- "Your saved setup" at the bottom, closed until you open it, has everything about what is saved: a copy to keep, the prompt for your AI, a box to load a setup, a link with your choices, and the "Danger zone"
- The "Danger zone" deletes what you tick, after one confirmation: your own openers, context lines and asks, sign-off lines, P.S. lines, your list of hidden lines (they come back), your copied messages, your name, your role and company details, or your choices (purpose, talked before, message type, which parts are on, line breaks and locks), which also brings the first questions back. "Everything" is a full reset. Items with nothing saved are greyed out.
- Copy puts the plain text on the clipboard
- "Next person", after you copy, gets the builder ready for another message: it picks other lines, as unlike the last 10 copied messages as it can, clears the recipient's name and puts the cursor there. Locked parts, your details and your choices stay, and so does who you want to be introduced to and why. What you talked about in a call is cleared, and so is a line that needs it, even a locked one. If no other line fits, it says that the lines are the same
- After you copy a message, leave the page and come back, a line under the message asks once if you know someone who writes these, with a button that copies a link to the home page. It waits until you come back so that the link doesn't replace a message you haven't pasted yet. It goes away when you close it, copy another message, press "Next person" or reload the page, and deleting your choices in the "Danger zone" lets it show again
- A link can open the builder already filled in, with the purpose, the recipient's name, talked before and the message type (see [Links that fill in the builder](#links-that-fill-in-the-builder)). "Copy a link with these choices", in "Your saved setup", makes one to the purpose's own page from your current choices, without names or your details
- "Several people at once" takes a list of first names (up to 100) and makes a message for each, with the purpose, details and format you already chose. No two people get the same opener, context and ask while there is an unused mix left. Like the builder, it stays away from the last 10 messages you copied for the same purpose, and a note under a message says when it couldn't. After that, each line is used about as often as the others. When the mixes run out, it says so. A locked part is the same for everyone. Each message can be shuffled and copied on its own, the list shows which ones you've copied, and a connection request is held to the same limit with that person's name
- "Copied messages" lists what you copied, newest first, from the builder and from "Several people at once", so you can mark the ones that got a reply. "Choose" then shows how often you copied each line and how many replies it got, such as "Copied 12, replies 3". An opener, context line or ask counts for the purpose you're in, and a sign-off or P.S. for all of them. A reworded line starts from zero. The app can't know what you really sent, so "Remove", which can be undone, is for a message you didn't. Copying again for the same person replaces their message in the list, unless it got a reply. Without a name, press "Next person" between people, or the same lines count once. Replies don't change which lines are picked, but new messages stay away from the last 10 you copied. The last 500 are kept, and "Copy setup" leaves them out
- "Write your own lines with your AI" gives you a prompt to paste into the AI you use: the instructions from [`SETUP.md`](public/SETUP.md) plus the built-in lines and your current setup. It hands back a setup, which you paste under "Load a setup". The app calls no AI itself. Agents that open links can start from [`AGENTS.md`](https://gruz0.github.io/cold-dm-builder/AGENTS.md)
- "Copy setup", in "Your saved setup", copies your whole setup (details, P.S. and sign-off lines, own lines, hidden lines, current picks and locks, and a diagnosis of why each own line is or isn't used) as JSON, and "Load a setup" loads one back after asking once, because it replaces what is saved, so a problem can be reproduced. The recipient's name is left out, and so are the details of an intro or a call

## A page for each purpose

| Purpose | Address |
| --- | --- |
| Looking for a role | <https://gruz0.github.io/cold-dm-builder/looking-for-a-role/> |
| Hiring | <https://gruz0.github.io/cold-dm-builder/hiring/> |
| Reconnecting | <https://gruz0.github.io/cold-dm-builder/reconnecting/> |
| Offering services | <https://gruz0.github.io/cold-dm-builder/offering-services/> |
| Following up | <https://gruz0.github.io/cold-dm-builder/following-up/> |
| Just connected | <https://gruz0.github.io/cold-dm-builder/just-connected/> |
| Asking for an intro | <https://gruz0.github.io/cold-dm-builder/asking-for-an-intro/> |
| Thanks after a call | <https://gruz0.github.io/cold-dm-builder/thank-you-after-interview/> |

Each has its own title, description and preview image, so a shared link says what it is for. It is the same builder with the same saved details. The first questions skip the purpose, and choosing another one takes you to the home page's address.

## A page for connection requests

<https://gruz0.github.io/cold-dm-builder/connection-request/> opens the builder with "Connection request" chosen. It has two example messages for each of the five purposes that can be a connection request, with their character counts, and each has "Use this one". Longer details than the example's can push a message over the limit, and then other lines take over.

The first question leaves out following up, just connected and thanks after a call, because they are direct messages only. If one of them is your saved purpose, the page asks for the purpose again, and you can keep yours. Keeping it, or switching to a direct message, takes you to the home page's address.

## Links that fill in the builder

```
https://gruz0.github.io/cold-dm-builder/hiring/#talked=no&format=request&name=Sarah
```

| Key | Values |
| --- | --- |
| `purpose` | `role`, `hiring`, `reconnect`, `services`, `followup`, `connected`, `intro`, `thanks`. Only needed on the home page's address, as in `/cold-dm-builder/#purpose=hiring`. On a page of its own it wins over the page |
| `name` | The recipient's first name, up to 60 characters |
| `talked` | `no` or `yes` |
| `format` | `dm` or `request` (a connection request). Not needed on the page for connection requests |

Every key is optional, and anything the builder doesn't know is ignored. On a first visit, the questions a link answers are skipped. After that, the link's purpose, talked before and message type replace your last choices, as if you had clicked them. Your own details and lines can't be set by a link.

In Google Sheets, with first names in column A, this makes a link for each row:

```
=HYPERLINK("https://gruz0.github.io/cold-dm-builder/hiring/#talked=no&name=" & ENCODEURL(A2), "Write to " & A2)
```

Keep the `#`. Browsers don't send what comes after it to the server, and the app clears it from the address bar before analytics loads. After a `?` instead, the name would be sent and the builder would ignore it.

Your own browser history still keeps the link as you opened it, with the name. The app can't remove that.

## Data and privacy

Everything runs in the browser. There is no backend, no account and no AI. The prompt for your own AI holds your details and lines, and goes only where you paste it. Your details, your own lines and the list of lines you hid are kept in your browser's `localStorage` on your device only, and the recipients' names, who you want to be introduced to and why, and what you talked about in a call are never saved. The list of copied messages is kept there too: the date, the purpose, talked before, the message type, which got a reply, and the lines as they are written, with `{role}` and not your role. So it has no names, unless you typed one into a line of your own. The app works with storage blocked, it just doesn't remember.

The app uses cookie-free Umami analytics on its production host for page visits and four fixed actions (an example used, a message shown, a message copied, the link to the app copied from the line under the message). That link ends in `?utm_source=share`, the same for everyone, so visits from it can be counted. Nothing you type is part of them.

This is an independent project, not affiliated with LinkedIn. It makes no promises about replies.

## Run locally

```bash
bun install
bun run dev
```

## Contributing

The easiest way to help is to suggest a line you wrote yourself, in [a form on GitHub](https://github.com/gruz0/cold-dm-builder/issues/new?template=suggest-a-line.yml) or by email to <hi@alexkadyrov.com>.

See [CONTRIBUTING.md](CONTRIBUTING.md) for project scripts, how to change the lines, and deployment notes.
