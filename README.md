# Cold DM Builder

**You know who to write to. You just don't know how to start.** Cold DM Builder gives you a short LinkedIn message to start from: a hello, one line about what you want, and one question. Pick what it's for, shuffle the lines until it sounds like you, copy it, and send it yourself.

It's free and there's no account. There's no AI in it, and nothing you type leaves your browser.

[Open the builder](https://gruz0.github.io/cold-dm-builder/) · [View the source](https://github.com/gruz0/cold-dm-builder)

![Cold DM Builder showing a short LinkedIn message, with controls to shuffle, lock and choose each part](public/og-image.png)

## When you might want it

| What's going on | Start here |
| --- | --- |
| You're looking for a job, and have to write to recruiters, founders or hiring managers who don't know you | [Looking for a role](https://gruz0.github.io/cold-dm-builder/looking-for-a-role/) |
| You had an interview or a call, and want to thank them properly | [Thanks after a call](https://gruz0.github.io/cold-dm-builder/thank-you-after-interview/) |
| You wrote to someone, and they never answered | [Following up](https://gruz0.github.io/cold-dm-builder/following-up/) |
| There's someone you haven't talked to in years, and it feels like you need a reason | [Reconnecting](https://gruz0.github.io/cold-dm-builder/reconnecting/) |
| You've just connected with someone, and the chat is still empty | [Just connected](https://gruz0.github.io/cold-dm-builder/just-connected/) |
| Someone you know, or almost know, could introduce you to the right person | [Asking for an intro](https://gruz0.github.io/cold-dm-builder/asking-for-an-intro/) |
| You want a LinkedIn recommendation, and don't want to leave them with a blank page | [Asking for a recommendation](https://gruz0.github.io/cold-dm-builder/asking-for-a-recommendation/) |
| You're hiring, and the person you want isn't looking | [Hiring](https://gruz0.github.io/cold-dm-builder/hiring/) |
| You freelance or consult, and have to tell people what you do | [Offering services](https://gruz0.github.io/cold-dm-builder/offering-services/) |
| You're not connected yet, and the note has to fit in 200 characters | [Connection requests](https://gruz0.github.io/cold-dm-builder/connection-request/) |

This is the kind of message you get:

> Hi Sarah,
>
> this is a cold message, but at least it's a short one.
>
> I'm looking for a founding engineer role at an early-stage startup.
>
> Do you know anyone who's hiring for that right now?
>
> Best,<br>Alex

If you have a list of people to write to, each of them can get a different mix of lines.

## Why it exists

I built it for myself. While job hunting I wrote short messages to founders, CEOs and CTOs, including people already in my connections whom I had never talked to, or hadn't talked to in years. After many rounds of rewriting, what worked was:

- three sentences at most: an opener, one line of context and one ask, then a sign-off and an optional P.S.
- a plain ask, not clever wording
- an opener that matches the relationship: "it's been a while" is wrong for a stranger, and "we've never spoken" is wrong for an old colleague
- variety, because the same text sent to 30 people gets recognised as a template

None of that is only about jobs, so the app now covers the other messages people put off, too.

Most "LinkedIn message generators" are AI wrappers, and their output reads like AI. This one picks from a fixed list of lines, and you mix them and change them to sound like you. The lines are in [`src/content.ts`](src/content.ts).

## How many messages it can make

The built-in lines make **2,759 different direct messages**, counting every mix of opener, context and ask:

| Purpose | Never talked | Talked before |
| --- | ---: | ---: |
| Looking for a role | 648 | 378 |
| Hiring | 100 | 80 |
| Reconnecting | – | 120 |
| Offering services | 224 | 140 |
| Following up | 60 | – |
| Just connected | 279 | – |
| Asking for an intro | 240 | 160 |
| Thanks after a call | – | 150 |
| Asking for a recommendation | – | 180 |

"Just connected" counts the messages for both answers to who sent the connection request: 210 if they did and 144 if you did, and 75 of those are the same.

That's before the sign-offs, your own lines and your P.S. A connection request has fewer, because lines that assume you're already connected are left out and the whole message has to fit in 200 characters, or 300 with LinkedIn Premium.

## What it does

### Put a message together

- **Nine purposes.** Each has its own lines and asks only for the details it needs. Your own details are saved, so you fill them in once.
- **Details that read well.** "A founding engineer" or "founding engineer", it works either way. Under the fields that go in the middle of a sentence you see how yours reads.
- **Openers that fit.** The app asks whether you've talked before, unless the purpose already says so, and picks openers to match. For someone who has just connected, it asks who sent the request, so you never thank them for accepting one they sent.
- **Shuffle and lock.** Shuffle one part or the whole message, lock the parts you like, and undo up to 20 steps.
- **Choose by hand.** "Choose", or a click on a line in the message, lists every line for a part. The ones you can't use right now are greyed out, with the reason.
- **Sign-off and P.S.** Pick a closing or add your own. The P.S. lines are all yours to write, because a fun fact only works if it's about you. Tick "Only when I choose it" for one that isn't for everyone, and it's never picked at random.
- **Shorter if you like.** The opener, the sign-off and the P.S. can each be switched off.

### Fit a connection request

- **A live character count.** The limit is 200 characters, or 300 with LinkedIn Premium. The name, the sign-off and the P.S. count too.
- **Only lines that fit.** Shuffling stays within the limit, and leaves out openers that assume you're already connected.
- **Not for every purpose.** Following up, just connected, thanks after a call and asking for a recommendation are direct messages only.

### Make the lines yours

- **Edit a line.** The pencil next to a built-in line opens it for editing and saves your version as a copy. If you leave a detail such as your role as it is, your version still changes with it. Your own lines have the pencil too.
- **Write your own.** Add openers, context lines and asks for any purpose. They can use your details, with placeholders like `{a:role}`.
- **Hide a line.** If you'd never say it, hide it and it won't be picked again. You can bring it back any time.
- **Use your own AI.** "Write your own lines with your AI" copies a prompt for the AI you use, and you paste its answer back. The app itself calls no AI. Agents that open links can start from [`AGENTS.md`](https://gruz0.github.io/cold-dm-builder/AGENTS.md).
- **Suggest a line.** Send in one you wrote, by email or in a public form on GitHub.

### Write to more than one person

- **Next person.** After you copy, it clears the name and picks other lines. Your saved details and locked parts stay. What you talked about in a call or worked on together is cleared, because it was about that person, and a locked line that needs it is replaced. A P.S. marked "Only when I choose it" is taken out too.
- **Several people at once.** Paste up to 100 names and get a message for each. If a name has more than one word, you choose which part of it to greet them with, or all of it. Everyone gets a different mix until the mixes run out, and then it tells you. A P.S. marked "Only when I choose it" is left out.
- **Fewer repeats.** New messages stay away from the last 10 you copied for the same purpose, and a note says when that wasn't possible.
- **Copied messages.** Mark the ones that got a reply, and see how often you copied each line and how many replies it got.

### Start faster

- **Examples.** Press "Use this one" on an example and fill in your own details.
- **[A page for each purpose](#a-page-for-each-purpose),** with example messages and every built-in line it can use.
- **[A page for connection requests](#a-page-for-connection-requests),** with ten examples that fit in 200 characters.
- **[Links that fill in the builder](#links-that-fill-in-the-builder),** for example one for each row of a spreadsheet.

### Keep, move or delete your setup

- **Save it as a file.** "Save as a file" keeps your details, lines and choices, and your copied messages with the replies you marked. The recipient's name is left out.
- **Load it back.** Load the file in this browser or another one. It replaces your details, lines and choices, and adds the copied messages that aren't there yet.
- **Copy it as text.** "Copy setup" is for your own AI or for reporting a problem. It leaves out your copied messages as well.
- **Delete what you want.** The "Danger zone" clears only what you tick, or everything.

## A page for each purpose

The addresses are in the table under [When you might want it](#when-you-might-want-it). Each has its own title, description and preview image, so a shared link says what it is for. It is the same builder with the same saved details. The first questions skip the purpose, and choosing another one takes you to the home page's address.

## A page for connection requests

<https://gruz0.github.io/cold-dm-builder/connection-request/> opens the builder with "Connection request" chosen. It has two example messages for each of the five purposes that can be a connection request, with their character counts, and each has "Use this one". Longer details than the example's can push a message over the limit, and then other lines take over.

The first question leaves out following up, just connected, thanks after a call and asking for a recommendation, because they are direct messages only. If one of them is your saved purpose, the page asks for the purpose again, and you can keep yours. Keeping it, or switching to a direct message, takes you to the home page's address.

## Links that fill in the builder

```
https://gruz0.github.io/cold-dm-builder/hiring/#talked=no&format=request&name=Sarah
```

| Key | Values |
| --- | --- |
| `purpose` | `role`, `hiring`, `reconnect`, `services`, `followup`, `connected`, `intro`, `thanks`, `recommend`. Only needed on the home page's address, as in `/cold-dm-builder/#purpose=hiring`. On a page of its own it wins over the page |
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

Everything runs in the browser. There is no backend, no account and no AI. The prompt for your own AI holds your details and lines, and goes only where you paste it. Your details, your own lines and the list of lines you hid are kept in your browser's `localStorage` on your device only, and the recipients' names, who you want to be introduced to and why, what you talked about in a call, and what you worked on with someone are never saved. The list of copied messages is kept there too: the date, the purpose, talked before, the message type, which got a reply, and the lines as they are written, with `{role}` and not your role. So it has no names, unless you typed one into a line of your own. A setup you save as a file has all of that except the recipients' names and the other things that are never saved. It goes only where your browser saves it. Which lines are in the message you are working on, and which are locked, are kept in `sessionStorage` for that tab, so the message is still there after a reload. The app works with storage blocked, it just doesn't remember.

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
