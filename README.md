![The name on the call keeps changing. The number doesn't.](docs/caller-id.svg)

```
00:00   You look up your airline's number, and you call it.
00:02   "Airline support. Don't worry, I can fix that for you."
00:05   "I just need your card number."
00:07   Who are you talking to?
```

# Who Picks Up

**Check a phone number before you call it.** Who Picks Up looks for the number on the company's own page, and remembers every company that number has said it was. Crisis helplines on school pages and ID cards go through the same check.

_The live page and the video are being added today._

Made for Fly.io Hack-mas. It lives on a Fly.io Sprite.

## Make three calls (60 seconds, no sign-up)

Everything is at the bottom of the page.

| Press | What you'll see |
| --- | --- |
| **Read a made-up copy of one** | A planted file, its digits in a fancy font so that filters miss them. Caught, because that number already said it was two other companies. |
| **Try 1-800-221-1212 for Delta** | The real number passes. Change any digit and try again. |
| **Read the made-up school's help page** | Three planted mistakes. See if it finds those three and leaves the good numbers alone. |

## Who's been calling

Scammers hide their own numbers in files on real school and city websites. The site is honest, so the number looks honest. On 1 January 2027 we looked for ourselves:

- **One number, twelve names.** Twelve files on other people's websites gave the same number for United, Delta, Southwest, British Airways, Frontier, Breeze, Copa, Cathay Pacific, Iberia, Expedia, Priceline and JustFly.
- **6 of 10** big companies had a fake support file in the first results when we searched for their customer service number, with the same words each time.
- **4 of 10** university help pages, read in the order a search gave them, had a crisis helpline that was wrong or closed.

Ten is a small test both times. It shows the problem is real, not how common it is.

## Calls that went wrong

- **December 2026.** [Google warned](https://blog.google/innovation-and-ai/technology/safety-security/fraud-scams-advisory-december-2026/) that scammers hide PDF brochures with fake airline and bank numbers on hijacked .edu and city pages.
- **Nova Scotia, 2026.** A man called what he believed was Air Canada's number. He was charged over $200 and [his $2,000 ticket was cancelled](https://www.castanet.net/news/Business/640236/Scammers-posing-as-airline-agents-plant-fake-phone-numbers-on-trusted-Canadian-sites).
- **United States, 2025.** People reported losing [nearly $1 billion to business impersonators](https://www.ftc.gov/news-events/news/press-releases/2026/06/ftc-data-show-people-reported-losing-3-point-5-billion-imposter-scams-2025), by every route.
- **United Kingdom, 2026.** The youth suicide line HOPELINE247 [stopped operating](https://opusllp.com/restructuring-insolvency/case-papyrus-in-administration/) in September. On 1 January 2027 its number was still on the websites of three UK councils.
- **Lancaster, California, 2019.** A school printed a suicide hotline on ID cards with two digits swapped. [Students reached a sex line](https://abc7.com/post/lancaster-school-badges-list-phone-sex-line-instead-of-suicide-prevention-number/5656614/).
- **App stores, 2019.** Six of 69 depression and suicide prevention apps [gave a wrong or non-existent helpline number](https://pubmed.ncbi.nlm.nih.gov/31852455/).

## What happens on the line

1. **It reads.** A number, a link, a PDF, a photo or pasted text. It finds every phone number, even in fancy digits like 𝟖𝟎𝟑 (`src/phone.js`).
2. **It asks who the number is meant to be.** The name beside it, above it, or in the title (`src/check.js`).
3. **It looks that company up.** 28 companies and 39 helplines are in its book with their official pages. For anyone else it reads the company's own site on the spot (`src/company.js`).
4. **It remembers.** Every name a number has used goes on the Sprite's disk (`src/claims.js`). That's how the twelfth company gives the first eleven away.
5. **It answers.** Right, one digit off, closed, old, not on its own page, one number for many companies, or not in our book.

No AI guesses a phone number. Plain rules decide, and every rule has a test (`npm test`).

## The night shift

Every night the Sprite wakes, opens the official page behind each number in its book, and confirms the number is still printed there (`src/nightly.js`). It never changes the book by itself. For a page it watches, it opens a GitHub issue with the exact fix and closes it once the page is right (`src/github.js`). Then it goes back to sleep.

## Why a Sprite picks up

- **Memory that survives sleep.** Catching one number as twelve companies means remembering the first eleven.
- **A safe place to open a stranger's file.** It holds nothing else, can be rolled back to a checkpoint, and a stranger's link can't reach its own network (`src/fetch.js`).
- **Awake for minutes, asleep for hours.**
- **No keys inside.** GitHub, and Tavily if you add it for web search (`src/search.js`), sign in through Fly.io's connectors. The code refuses to touch any repository but the one named in `package.json`.

## What it won't say

- **"This is a scam."** "Not on its own page" isn't proof, and the page says so.
- **The whole number, when it's live.** If a number poses as several companies, the middle digits are hidden so nobody calls it by accident.
- **Anything at all, on the phone.** It never calls or texts a number.

## Put your own on the line

Inside a new Sprite:

```bash
curl -fsSL https://raw.githubusercontent.com/unborn7g/who-picks-up/main/setup.sh | bash
```

Then connect GitHub (and Tavily, if you want web search) in the Fly.io dashboard under **Connectors** and give this Sprite access. It finds both by itself.

On your own computer, with Node 22 or newer: `npm start`, then open `http://localhost:8080`. There is nothing to install. Photos need `tesseract` and PDFs need `pdftotext`.

## Limits

- The book holds 28 companies and 39 helplines. For any other company, give its web address.
- Some company sites turn checkers away or show their number only after you sign in. Then it says it couldn't read one.
- A big company can have real numbers that aren't on the page we check. Start from the company's site or app when in doubt.
- Numbers inside a picture on a web page are missed, so drop the picture in as a file.

## Credits

Typeface: Radio Canada Big, SIL Open Font License. Code: MIT.

**If you need to talk to someone now:** US and Canada, call or text 988. UK and Ireland, call Samaritans on 116 123. Australia, call 13 11 14. Anywhere else, [findahelpline.com](https://findahelpline.com).
