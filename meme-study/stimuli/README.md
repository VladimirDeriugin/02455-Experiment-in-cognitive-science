# Stimuli, organised by source

This is where **you** keep the memes. Three folders, named after who made them:

```
stimuli/
  human/     h01  h02  ...  h10               the 10 human-made memes
  gemini/    p01  p02  ...  p20               Gemini's version of each premise
  chatgpt/   p01  p02  ...  p20               ChatGPT's version of each premise
```

`.jpg`, `.jpeg`, `.png` and `.webp` all work — whatever the model gave you.

**The id is the filename.** `gemini/p04` and `chatgpt/p04` must be the two
models' answers to the *same* premise; that pairing is what makes H2 a
comparison between models rather than between jokes. Get it wrong and the
study silently measures nothing.

Then:

```bash
npm run prepare-stimuli
npm run check-balance
```

`prepare-stimuli` writes `public/memes/s01.jpg … s50.jpg` — the files
participants actually download.

## Why the two-folder dance

`public/` is served to the browser, so a URL like `/memes/gemini/p04.png` tells
every participant which memes are AI-made before they rate them. People rate a
joke lower when they know a machine wrote it, which is the exact effect this
study is trying to measure, so the delivered names are meaningless and the
mapping (`lib/stimuli.ts`) stays on the server.

Keep these folders named however you like **here**. Never name anything in
`public/` after a source.

## What prepare-stimuli does to the images

All 50 are re-encoded to JPEG, max 800 px on the longest edge, quality 85,
never upscaled. That is deliberate:

- **One rendering pipeline.** If the human memes are screenshots from meme pages
  and the AI ones are clean model exports, participants discriminate on image
  quality instead of humour, and the funniness comparison means nothing. The
  script prints the median size and weight per group and warns when the two
  drift apart — look at the warning, it is the one confound the app cannot fix
  for you.
- **Metadata is dropped.** Image generators write provenance into EXIF, IPTC and
  C2PA blocks, so a participant who saves an image and opens it in a viewer
  could otherwise read which model made it.

Both the originals here and the generated files in `public/memes/` are committed.
The originals are the master copy: `public/memes/` can be regenerated from them
at any time, and they are what makes the stimulus set reconstructable later.
