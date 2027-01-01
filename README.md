![The Who Picks Up page: a red telephone receiver beside the words: Who really picks up?](docs/hero.jpg)

```
00:00   You look up your airline's number, and you call it.
00:02   "Airline support. Don't worry, I can fix that for you."
00:05   "I just need your card number."
00:07   Who are you talking to?
```

# Who Picks Up

**An agent that works the night shift on phone numbers.** It's built to live on its own Fly.io Sprite: reread the official page behind every number in its book, check the pages it has been asked to watch, and open a GitHub issue with the exact fix when one of them would send people to the wrong place. When the page is right, it closes the issue and goes back to sleep.

You can also hand it a number yourself. It looks for it on the company's own page, and remembers every company that number has said it was. Crisis helplines on school pages and ID cards go through the same check.

**[Open the live page](https://unborn7g.github.io/who-picks-up/)** and press **60-second test**.

Built during Fly.io Hack-mas, December 2026.

## What has run, and what hasn't

- **Runs today, on the live page:** checking a number or pasted text, the 60-second test, and the book of 28 companies and 39 helplines.
- **Hasn't run on a Sprite yet.** Fly.io's account check blocked ours before the agent could start. `setup.sh` is written for one and was rehearsed on an ordinary Linux machine.
- **Tested with stand-ins only:** the GitHub, Box and Deepgram connectors. No real issue, Box note or voicemail has gone through them yet.

## Test it in 60 seconds

Open the page and press **60-second test** at the top. No sign-up. The agent tests itself in front of you:

| It does this | So you can see that |
| --- | --- |
| Takes a real company's number and breaks one digit at random | it catches a slip it has never seen before |
| Checks a real number that nobody touched | it doesn't cry wolf |
| Reads a made-up copy of a planted file | that number had already said it was two other companies |
| Reads a made-up school's help page | it finds the three planted mistakes and leaves the good numbers alone |

Then try your own number at the top.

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

This is what a shift is built to do. The Sprite wakes, opens the 58 official pages behind the numbers in its book, and confirms each number is still printed there (`src/nightly.js`). It never changes the book by itself. For a page it watches, it opens a GitHub issue with the exact fix and closes it once the page is right (`src/github.js`). Then it goes back to sleep. It can wake itself every night with the timer in the [set-up steps](#put-your-own-on-the-line). Everything it does gets a line and a time, and the page shows that log as it was written. A page that a visitor asks it to watch stays private: its address never goes into the log.

## Who does what

This is how it's built. See [what has run](#what-has-run-and-what-hasnt).

- **Fly.io Sprite: its own computer.** It's made to sleep there between shifts and keep everything it has learned.
- **GitHub: where it reports.** Each wrong number on a page it watches gets an issue with the right one in it, and the issue closes once the page is fixed (`src/github.js`).
- **Box: where files come in.** Drop an ID card or a poster in one folder before it's printed. It checks every number and leaves a note beside the file (`src/box.js`).
- **Deepgram: its ears.** It turns a voicemail into text, so the number you were told to call gets checked like any other (`src/voice.js`).

## Why this has to live on a Sprite

- **Memory that survives sleep.** Catching one number as twelve companies means remembering the first eleven.
- **A safe place to open a stranger's file.** It holds nothing else, can be rolled back to a checkpoint, and a stranger's link can't reach its own network (`src/fetch.js`).
- **Awake for minutes, asleep for hours.**
- **No keys inside.** GitHub, Box, Deepgram, and Tavily if you add it for web search (`src/search.js`), sign in through Fly.io's connectors. The code refuses to touch any repository but the one named in `package.json`.

## What it won't say

- **"This is a scam."** "Not on its own page" isn't proof, and the page says so.
- **The whole number, when it's live.** If a number poses as several companies, the middle digits are hidden so nobody calls it by accident.
- **Anything at all, on the phone.** It never calls or texts a number.

## Put your own on the line

Inside a new Sprite:

```bash
curl -fsSL https://raw.githubusercontent.com/unborn7g/who-picks-up/main/setup.sh | bash
```

It fetches the code, runs the tests, starts the page and works a first night shift. Then connect GitHub, Box and Deepgram (and Tavily, if you want web search) in the Fly.io dashboard under **Connectors** and give this Sprite access. It finds them by itself, and runs without any you leave out.

A Sprite's address is private until you open it up. These two are set from outside, with Fly.io's own `fly` command, and the script prints them with your paths filled in:

```bash
fly sprites config update -o <org> <sprite> --url-auth public        # let anyone open the page
fly sprites automations create -o <org> <sprite> night --cron '0 2 * * *' --exec --after sleep_if_woken --timeout 15m -- <the line setup.sh prints>
```

On your own computer, with Node 22 or newer: `npm start`, then open `http://localhost:8080`. There is nothing to install. Photos need `tesseract` and PDFs need `pdftotext`.

## Limits

- The book holds 28 companies and 39 helplines. For any other company, give its web address.
- Some company sites turn checkers away or show their number only after you sign in. Then it says it couldn't read one.
- A big company can have real numbers that aren't on the page we check. Start from the company's site or app when in doubt.
- Numbers inside a picture on a web page are missed, so drop the picture in as a file.

## Credits

Typeface: Bricolage Grotesque, SIL Open Font License (`public/fonts/OFL.txt`). The telephone and the plane are our own 3D models. Code: MIT.

**If you need to talk to someone now:** US and Canada, call or text 988. UK and Ireland, call Samaritans on 116 123. Australia, call 13 11 14. Anywhere else, [findahelpline.com](https://findahelpline.com).
