# Who Picks Up

**You look up an airline's phone number and call it. Who really picks up?**

Scammers hide their own phone numbers in files on real school and city websites, dressed up as airlines and banks. Who Picks Up checks a number against the company's own page, and remembers every company a number has claimed to be. It checks crisis helplines on school pages and ID cards the same way, because one wrong digit there can cost someone the help they needed.

_The live page and the video are being added today._

Built for Fly.io Hack-mas. It runs on a Fly.io Sprite.

## What we found on 1 January 2027

- **One phone number said it was twelve companies.** We read twelve files hidden on other people's websites: United, Delta, Southwest, British Airways, Frontier, Breeze, Copa, Cathay Pacific, Iberia, Expedia, Priceline and JustFly. Every file gave the same number. We mask it here so nobody calls it by accident, and we don't name the websites, because they were abused.
- **6 of 10.** We searched for the customer service number of ten big companies with the same words each time. For six, a fake support file on somebody else's website was in the first results.
- **4 of 10.** We read ten university help pages in the order a search gave them. Four had a crisis helpline that was wrong or closed.

Ten is a small test both times. It shows the problem is real, not how common it is.

## For judges: 60 seconds

1. At the bottom of the page, press **Read a made-up copy of one**. It's a planted file with its digits in a fancy font so that filters miss them. It's caught anyway, because that number already said it was two other companies.
2. Press **Try 1-800-221-1212 for Delta**, then change any digit and try again.
3. Press **Read the made-up school's help page**. It has three planted mistakes. Check that it finds those three and leaves the good numbers alone.

No sign-up, no key.

| What to look for | Where |
| --- | --- |
| Memory on the Sprite's own disk: who each number has claimed to be | `src/claims.js` |
| Reads a company's own site live when it isn't in the book | `src/company.js` |
| Wakes on a schedule, re-reads every official page, sleeps | `src/nightly.js` |
| GitHub connector: opens an issue with the fix, closes it when the page is right | `src/github.js` |
| Optional Tavily connector: finds other pages that carry a number | `src/search.js` |
| Plain rules decide. No AI guesses a phone number | `src/phone.js`, `src/check.js` |
| Strangers' links can't reach the Sprite's own network | `src/fetch.js` |
| Every rule has a test | `npm test` |

## It has happened

- **December 2026.** [Google warned](https://blog.google/innovation-and-ai/technology/safety-security/fraud-scams-advisory-december-2026/) that scammers hide PDF brochures with fake airline and bank numbers on hijacked .edu and city pages.
- **Nova Scotia, 2026.** A man called what he believed was Air Canada's number. He was charged over $200 and [his $2,000 ticket was cancelled](https://www.castanet.net/news/Business/640236/Scammers-posing-as-airline-agents-plant-fake-phone-numbers-on-trusted-Canadian-sites).
- **United States, 2025.** People reported losing [nearly $1 billion to business impersonators](https://www.ftc.gov/news-events/news/press-releases/2026/06/ftc-data-show-people-reported-losing-3-point-5-billion-imposter-scams-2025), by every route.
- **United Kingdom, 2026.** The youth suicide line HOPELINE247 [stopped operating](https://opusllp.com/restructuring-insolvency/case-papyrus-in-administration/) in September. On 1 January 2027 its number was still on the websites of three UK councils.
- **Lancaster, California, 2019.** A school printed a suicide hotline on ID cards with two digits swapped. [Students reached a sex line](https://abc7.com/post/lancaster-school-badges-list-phone-sex-line-instead-of-suicide-prevention-number/5656614/).
- **App stores, 2019.** Six of 69 depression and suicide prevention apps [gave a wrong or non-existent helpline number](https://pubmed.ncbi.nlm.nih.gov/31852455/).

## How it works

```
a number, a page, a PDF or a photo
        │
every phone number on it, even in fancy digits like 𝟖𝟎𝟑
        │
whose number is it meant to be?  (the name beside it, above it, or in the title)
        │
   ┌────┴──────────────────────┬───────────────────────────────┐
the book:                   the company's own site,        the memory:
39 helplines, 28 companies  read live when it isn't        every company this number
with their official pages   in the book                    has claimed to be
        │
right │ one number, many companies │ not on its own page │ one digit off │ closed │ old │ not in our book
```

**The book checks itself.** Every night the Sprite re-opens the official page behind each number and confirms it's still printed there. It never changes the book by itself.

**It doesn't accuse.** "Not on its own page" doesn't prove a number is a scam, and the page says so. A number it can't place is "not in our book".

**It hides live scam numbers.** When a number poses as several companies, the page masks the middle digits.

**It never calls or texts a number.**

## Why it needs a Sprite

- One number can only be caught posing as twelve companies if something remembers the first eleven. That memory lives on the Sprite's disk and survives every sleep.
- It opens planted files from strangers, so it lives in a computer that holds nothing else and can be rolled back to a checkpoint.
- It works for a few minutes a night and sleeps the rest.
- Its GitHub and search sign-ins stay with the connectors. There is no token in this code or on that disk. The code refuses to touch any repository but the one named in `package.json`.

## Run your own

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

Typeface: Schibsted Grotesk, SIL Open Font License. Code: MIT.

**If you need to talk to someone now:** US and Canada, call or text 988. UK and Ireland, call Samaritans on 116 123. Australia, call 13 11 14. Anywhere else, [findahelpline.com](https://findahelpline.com).
