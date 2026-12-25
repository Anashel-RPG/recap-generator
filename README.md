# Recap Generator

A funny year in review of you and your AI, from one prompt.

![The show: the numbers of an invented person named Charlie, one after the other](docs/show.webp)

**Make yours:** https://recap.lifeandlogic.ai

**See mine:** https://recap.lifeandlogic.ai/r/mgmiimrus5isnivb

[![My own last slide: a robot and a bulldog under one blanket, named An old couple, with 1,635 kind words and 415 swear words](docs/anashel.jpg)](https://recap.lifeandlogic.ai/r/mgmiimrus5isnivb)

You paste a prompt in your AI. It counts your year on your own computer and saves a small file. You drop the file on the site and it plays: how many prompts you sent, how many times you swore, how many times your AI told you it was fixed. The last slide says which of twenty couples the two of you are.

I put the whole site here so you can run it yourself if I close mine one day.

- [Make your recap](#make-your-recap)
- [Your conversations stay private](#your-conversations-stay-private)
- [Run the site yourself](#run-the-site-yourself)
- [Propose a stat](#propose-a-stat)
- [Correct a translation](#correct-a-translation)
- [Where things are](#where-things-are)

## Make your recap

### 1. Copy the prompt and paste it in your AI

![The home page, with the prompt open beside it](docs/prompt.jpg)

Press **Copy the prompt** on [the site](https://recap.lifeandlogic.ai). Copy it from there, because the site fills in the year and the word lists.

Paste it in an AI that can run a program on your computer, such as Claude Code, the Claude app, Codex, Gemini CLI, Cursor or VS Code. It writes a small program, tests it on an invented history, then counts yours. When your AI can launch helper agents, the prompt puts several of them to work at the same time.

| Where you talk to your AI | Where the prompt finds it |
|---|---|
| Claude Code, Codex, Gemini CLI, and the Claude app's Code and Cowork sessions | On your computer, by itself |
| Cursor, VS Code | On your computer, when your AI can tell your messages from the rest |
| Claude chats, on the web, your phone or in the app | In an export: **Settings**, **Privacy**, **Export data** |
| ChatGPT chats, on the web, your phone or in the app | In an export: **Settings**, **Data controls**, **Export data** |
| Gemini chats, on the web or your phone | In an export from [Google Takeout](https://takeout.google.com) |

An export arrives by email and can take a few days. You can count your computer now and make another recap later.

It stops once, to show you which months it found and ask two things: do you have an older computer, a backup or an export to add, and which months do you want to keep? Claude Code deletes its conversations after 30 days, so a year can have holes. It reads your files where they are, and it never asks you to upload your history.

You get a file named `recap.json` in your Downloads folder.

### 2. Drop `recap.json` on the site

![The form, with a label, the approval and the Generate button](docs/form.jpg)

You can drop it anywhere on the page. Pick a label, tick the box and press **Generate**. If your AI made a mistake in the file, the page gives you a message to paste back to it.

### 3. Press Play

![The last slide: a picture of the couple, with a chart of six numbers](docs/couple.jpg)

Then share the link, or save the picture.

## Your conversations stay private

You can read [the whole prompt](PROMPT.md) before you paste it. It opens with these rules:

- Your AI writes a program that reads your history and gives back only numbers. Your AI never reads your conversations, and it never asks you to attach them.
- The program skips a whole conversation when it finds a sensitive word in it, such as *therapy* or *divorce*.
- `recap.json` has counts, the names of the models, programming languages, and words from two short lists. It has no sentence, no subject, no file name and no exact date.
- Your AI sends nothing. The page checks the file in your browser, and the file leaves your computer when you press **Generate**.

A recap is public once you generate it. Your label can be anything, so please don't use your real name.

## Run the site yourself

![The home page, with three robots on a sofa](docs/home.jpg)

### On your computer

You need [Node](https://nodejs.org) 22.19 or newer.

```bash
git clone https://github.com/Anashel-RPG/recap-generator.git
cd recap-generator
npm install
npm start
```

Open http://localhost:8787. The recaps you generate there stay on your computer, in the `.wrangler` folder.

### On the web

It runs on [Cloudflare Workers](https://developers.cloudflare.com/workers/) with Durable Objects, so you need a Cloudflare account.

1. Connect your computer to your account:

   ```bash
   npx wrangler login
   ```

2. If you have a domain on Cloudflare, write it in `wrangler.toml`, on the `routes` line, and remove the `#` in front of that line. Without one, the site gets a `workers.dev` address and works the same, only slower, because Cloudflare keeps no cache there.

3. Check everything and put it online:

   ```bash
   npm run deploy
   ```

The prompt and every link use the address of your own site.

### Before you share your address

This copy accepts ten uploads a minute from one connection (`wrangler.toml`), thirty a day from one connection and 10,000 a day from everybody (`src/door.ts`). It publishes any label that people type, and it has no delete button. Add a filter for the labels and a delete button before you open your site to strangers.

## Propose a stat

[Open an issue](https://github.com/Anashel-RPG/recap-generator/issues/new/choose) with your idea, or send a pull request, and I will add the good ones.

A good stat is a count that a program can find in the history without understanding the conversation. Dates, hours, names and subjects stay out.

To add one yourself, take `total.sorry` as a model and follow it through these files:

1. `PROMPT.md`: one line in the table that says exactly what to count, and the field in the shape at the end.
2. `src/counts.ts`: the field and its highest value. The site refuses any field that is not there.
3. `web/story.ts`: the slide, with its number and its sentence.
4. `test/sample.mjs`: a value for the tests.

If the home page should show its total for everybody, add it to `src/totals.ts`, `web/home.ts` and the files in `web/languages/`.

Then run everything:

```bash
npm run check
```

## Correct a translation

The home page speaks forty languages, and the show is in English. An AI wrote the translations and no native speaker has read them yet, so a correction is very welcome.

Each language is one file in [`web/languages`](web/languages), named by its code. Change the words, keep `{n}` where it stands, and send a pull request.

For a new language, copy `en.json`, translate it, and add its code to the two lists in `web/languages.ts`.

## Where things are

![The twenty couples](docs/couples.jpg)

| Path | What it does |
|---|---|
| `PROMPT.md` | The prompt that people paste |
| `src/counts.ts` | Checks a file, field by field, and writes its rules at `/recap.schema.json` |
| `src/index.ts` | The pages, the links and the uploads |
| `src/recap.ts`, `src/totals.ts`, `src/door.ts` | Keep a recap, the totals, and the limits |
| `web/story.ts` | Every sentence of the show |
| `web/couples.ts` | The twenty couples and the rule that picks each one |
| `web/play.ts`, `web/chart.ts`, `web/poster.ts` | The player, the charts and the picture to save |
| `web/languages/` | The words of the home page |
| `pictures/` | The scenes, the books and the cards that networks show under a link |
| `scripts/build.mjs` | Builds the site in `dist/` |
| `scripts/cards.mjs` | Draws the cards again after a change to a couple. It needs Chrome |

Charlie is invented, with all the numbers in these pictures. The picture under **See mine** shows my real year.

## Licence

The code is under the [MIT licence](LICENSE). The pictures are under [CC BY 4.0](LICENSE-ART), and I made them with an AI image model. The four fonts, Bagel Fat One, Dela Gothic One, Plus Jakarta Sans and Manrope, come from npm with their own open licence.

This is a personal project. It has no affiliation with any AI company.
