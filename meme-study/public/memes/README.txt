GENERATED FOLDER -- do not edit these files by hand.

s01.jpg .. s25.jpg are written by `npm run prepare-stimuli` from the three
source folders in ../../stimuli/ (human, gemini, chatgpt). Which file is which
is recorded in ../../lib/stimuli.ts and only there.

The filenames are meaningless on purpose. Participants can read the image URL
in their browser's network tab, and a participant who knows a meme is
AI-generated rates it differently -- which is the effect the study measures.
Never rename these to anything descriptive, and never add a subfolder named
after a source.

To change a stimulus: replace it in ../../stimuli/<source>/ and re-run
`npm run prepare-stimuli`, then `npm run check-balance`.
