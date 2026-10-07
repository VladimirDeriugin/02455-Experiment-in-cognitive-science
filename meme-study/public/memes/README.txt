25 stimulus images go in this folder: s01.jpg .. s25.jpg.

Which file is which is recorded in ../../lib/stimuli.ts and ONLY there:

    5 human-made memes        shown to every participant
    10 premises x 2 models    Gemini and ChatGPT, same prompts, same premise

The filenames are meaningless on purpose. Participants can read the image URL
in their browser's network tab, and a participant who knows a meme is
AI-generated rates it differently -- which is the effect the study measures.
Do not rename them to anything descriptive.

Two things `npm run check-balance` enforces, and one it cannot:

  - every file is .jpg (a .png among them would be the answer key)
  - all 25 files exist
  - NOT CHECKED: that they look like they came from the same place.

That last one decides whether the study measures humour or image quality. If
the human memes are screenshots from meme pages (whatever resolution, whatever
recompression) and the AI memes are clean model exports, participants are
rating the rendering. Put all 25 through one pipeline before copying them here:

  magick mogrify -path public/memes -resize 1080x1080\> -quality 85 -format jpg <sources>/*

Check the result by eye at phone width. Anything that still looks systematically
different between the human and the AI set is a confound.
