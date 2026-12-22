# Set up Cold DM Builder

[Cold DM Builder](https://gruz0.github.io/cold-dm-builder/) puts a short LinkedIn message together from separate lines: an opener, one line of context and one ask. This file tells an AI how to write those lines for you.

**If that's you:** in the app, open "Your saved setup" at the bottom, copy the prompt under "Write your own lines with your AI", paste it into your AI, and paste the JSON it gives you under "Load a setup".

The rest is for the AI.

## What to do

1. Read the person's current setup, if they gave you one. Everything in it stays unless they ask you to change it, because loading replaces what is saved in the app.
2. If you don't know enough to write in their voice, ask before writing. Useful: what they use the app for, what they do, a few messages they have sent (above all ones that got replies), and true things about them for a P.S.
3. Add lines to `ownLines`, `psLines` and `signoffLines`.
4. Return the **whole setup** as one JSON code block: what they had plus what you added. No comments inside the JSON, because the app can't read them.

## How a message is put together

```
Hi Sarah, <opener> <context> <ask>

<sign-off>
<their name>

P.S. <optional>
```

The app picks each part at random, and mixes the person's lines with its built-in ones. So any opener must read well before any context of the same purpose, and any context before any ask. A line can lean on what all lines of that purpose say, never on one particular line.

Read the built-in lines before writing, and don't repeat or reword them. A line that repeats one, or another of the person's own, is loaded but never used. The app's prompt lists them under "Lines already in the app". If you don't have that list, they are in [`content.ts`](https://raw.githubusercontent.com/gruz0/cold-dm-builder/master/src/content.ts).

## Writing rules

- One sentence per line, written like something typed in a chat. Each line ends with a full stop or a question mark.
- Use their words and their tone. Prefer a line adapted from a message they really sent over a new one.
- No "I hope this message finds you well", no "I'm reaching out because", no exclamation marks, emoji or arrows.
- An opener follows `Hi Sarah,` so it starts in lowercase, unless the first word is "I" or a proper noun. Context and ask lines start with a capital letter.
- Don't write the greeting, the recipient's name or the sender's name into a line. The app adds them.
- Keep a line at 110 characters or less. A connection request has 200 characters for the whole message, or 300 with LinkedIn Premium, so write some short ones if they send those.
- An opener that mentions time ("it's been a while") is for `"known"` only. One that says you've never spoken is for `"new"` only.
- An opener that assumes you're already connected ("we're connected here but…") needs `"dmOnly": true`.

## Honesty rules

- No invented facts, achievements, numbers or fun facts. A P.S. comes only from something the person told you. If they told you nothing, add none.
- Nothing that pretends to remember the recipient, or to have read their work. The same line goes to many people.
- No claims about reply rates or results.

## Purposes

| `purposeId` | For | What context and ask lines do | Placeholders |
| --- | --- | --- | --- |
| `role` | Looking for a role | Say you're looking, then ask to hear about openings | `{role}`, `{a:role}`, `{company_type}` |
| `hiring` | Writing to a candidate | Say you're hiring, then ask if they'd talk | `{role}`, `{a:role}`, `{company}` |
| `reconnect` | Restarting a conversation | Say there's no agenda, then ask how they are | none |
| `services` | Freelancers writing to potential clients | Say what you do, then ask if it's useful to them | `{service}` |
| `followup` | A second message after no reply | Say you're still interested, then give an easy way to say no | none |
| `connected` | A first hello to a new connection | Say what you do, then ask about them | `{service}` |
| `intro` | Asking someone to introduce you to a person they may know | Say who you want to meet and why, then ask for the intro and make it easy to say no | `{target}`, `{reason}` |
| `thanks` | Saying thanks after a call or a job interview | Say what was good about talking, then name the next step or close without pressure | `{topic}` |
| `recommend` | Asking someone they've worked with for a LinkedIn recommendation | Say what they worked on together or why this person, then ask for the recommendation | `{project}`, `{highlight}` |

A placeholder is filled from `profile.fields`, and a line is skipped while its field is empty. `{target}` (who the person wants to meet), `{reason}` (what they want to talk about), `{topic}` (what they talked about), `{project}` (what they worked on together) and `{highlight}` (what the recommendation could mention) are different: they are typed in the app for each message and never saved, so use them in lines but don't add them to `profile.fields`. No other placeholder works, `{name}` included. `{a:role}` puts "a" or "an" in front of the role.

`reconnect` is always for people you've talked to: its openers are `"known"`, and it has no `"new"` ones.

`followup` is for someone who hasn't replied, so its openers are `"new"`, and it has no `"known"` ones. It is a direct message only. The app doesn't know what the first message said, so ask the person before writing a line that refers to it.

`connected` is for someone who has just become a connection, so its openers are `"new"`, and it has no `"known"` ones. It is a direct message only. The app asks who sent the connection request, so a line that says who did, or only fits one of them, needs `requestFrom`: `"them"` for "thanks for the invite", `"me"` for "thanks for accepting". A line without it has to work either way.

`intro` is written to the person who could make the introduction, not to the one they'd introduce. Don't write a line that says they know that person, because a connection on LinkedIn may be a stranger. `{target}` reads after "talk to", as in `someone on the payments team at Acme`, and `{reason}` reads after "about". A context line only says who and why, so every ask has to ask for the intro.

`thanks` is for someone the person has just talked to, so its openers are `"known"`, and it has no `"new"` ones. It is a direct message only. The app doesn't know when they talked, or whether it was a call or an interview, so don't write a line that says. `{topic}` reads after "about", as in `how your team handles onboarding`. It is optional, so write some context lines without it.

`recommend` is for someone the person has worked with, so its openers are `"known"`, and it has no `"new"` ones. It is a direct message only. The app doesn't know how long ago they worked together, or who was whose manager or client, so don't write a line that says. `{project}` reads after "on", as in `the billing redesign`, and `{highlight}` reads after "about", as in `how we handled the launch`. Both are optional, so write some context and ask lines without them. A context line only says what they did or why this person, so every ask has to ask for the recommendation.

## The fields

- `app` and `version`: always `"cold-dm-builder"` and `1`.
- `profile`: keep what the person had. To fill in an empty one:
  - `fields.role`: the role they want. `{role}` and `{a:role}` use it in `role`.
  - `fields.hiringRole`: the role they're hiring for. `{role}` and `{a:role}` use it in `hiring`. There is no `{hiringRole}`.
  - `fields.companyType`: with its article, as in `an early-stage startup`.
  - `fields.company`: their company.
  - `fields.service`: finishes the sentence "I …", so it starts with a verb.
  - `fields.signature`: their name.
  - `purposeId`: from the table above. `relationship`: `"new"` or `"known"`. `format`: `"dm"` or `"request"` (a connection request).
  - `requestFrom`: who sent the connection request, for `connected` only: `"them"`, `"me"` or `"unsure"`.
  - `premium`: `true` only if the person says they have LinkedIn Premium.
  - `psOn`: set it to `true` if you add the first P.S. lines.
- `ownLines`: each has
  - `id`: unique text, such as `"ai-role-opener-1"`. Keep the ids that are already there.
  - `purposeId`: from the table.
  - `part`: `"opener"`, `"context"` or `"ask"`.
  - `relationship`: an opener is `"new"` (never talked) or `"known"` (talked before). A context or ask can also be `"both"`, which is the usual choice.
  - `text`: the sentence.
  - `dmOnly`: only when `true`.
  - `requestFrom`: only for `connected`, and only when the line depends on it: `"them"` or `"me"`.
- `psLines` and `signoffLines`: each has an `id` and a `text`. A sign-off is a closing such as `"Warmly,"`. The app already has `Best regards,`, `Best,`, `Kind regards,`, `Thanks,`, `Thank you,` and `Cheers,`.
  - `onlyWhenChosen`: for `psLines` only, and only when `true`. The app never picks that P.S. at random: the person chooses it for one message. Use it for a P.S. that only some people would get, such as a joke about their trade, and keep it on the lines that have it.
- `hiddenLines`: lines of the app's own that the person never wants used, word for word, such as `["long time no talk."]`. Keep the list, or those lines come back. Don't write a line that sounds like one of them, and only add to the list if the person asks you to.
- `selection`: what is picked and locked right now. Leave it as it is, or leave it out.

## Example

This shows the shape only. Don't copy its lines or details.

```json
{
  "app": "cold-dm-builder",
  "version": 1,
  "profile": {
    "fields": {
      "role": "backend engineer",
      "hiringRole": "",
      "companyType": "a small product company",
      "company": "",
      "service": "",
      "signature": "Sam"
    },
    "purposeId": "role",
    "relationship": "new",
    "format": "dm",
    "openerOn": true,
    "psOn": true,
    "signoffOn": true,
    "setupDone": true
  },
  "ownLines": [
    {
      "id": "ai-role-opener-1",
      "purposeId": "role",
      "part": "opener",
      "relationship": "new",
      "text": "I'd rather write to you than fill in another form."
    },
    {
      "id": "ai-role-context-1",
      "purposeId": "role",
      "part": "context",
      "relationship": "both",
      "text": "Most of my work has been on payment systems, and I want my next role to be {a:role} one."
    },
    {
      "id": "ai-role-ask-1",
      "purposeId": "role",
      "part": "ask",
      "relationship": "both",
      "text": "Who on your side would be the right person to talk to?"
    }
  ],
  "psLines": [{ "id": "ai-ps-1", "text": "P.S. I make my own hot sauce, with mixed results." }],
  "signoffLines": [{ "id": "ai-signoff-1", "text": "Warmly," }]
}
```
