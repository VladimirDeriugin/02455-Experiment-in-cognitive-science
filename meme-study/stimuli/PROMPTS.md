# Generating the AI stimuli

The two models must answer the **same twenty premises** with the **same
prompts**. That is what makes H2 a comparison between Gemini and ChatGPT rather
than a comparison between two different sets of jokes — if the premises differ,
any rating difference could just be that one set of jokes was better, and the
hypothesis is untestable.

The current set does not do this: Gemini's memes and ChatGPT's memes answer
different premises, so `premise_id` in the data is a pair slot, not a shared
premise. The set works end to end and can be collected on, but H2 cannot be
reported the way the report describes it until both sets are regenerated.

## The twenty premises

Edit these freely — they are a starting point, not a result. Keep them varied
(the first Gemini set failed partly by being ten versions of one "3 AM" theme),
relatable to students, and clear of anything sexist, racist, ageist or otherwise
discriminatory, per the ethics section.

```
p01  Opening a group chat to 47 unread messages and immediately closing it again.
p02  Realising during the exam that you studied the wrong chapter.
p03  The moment a lecturer says "this will be on the exam".
p04  Standing in front of an open fridge hoping new food has appeared since last time.
p05  Laptop at 3% in a lecture hall where every socket is taken.
p06  Starting a group project and finding you are the only one who has opened the document.
p07  Setting eight alarms and defeating every one of them in your sleep.
p08  Arriving late and the only free seat is in the front row.
p09  Cooking pasta for one and producing enough for a family of six.
p10  Telling yourself "just one more episode" at 1 AM on a weeknight.
p11  Printing something five minutes before the deadline and the printer choosing violence.
p12  Promising yourself you will start the assignment at 09:00 and starting at 23:00.
p13  Hunting for a free study spot during exam season.
p14  Your headphones dying mid-commute, leaving you alone with your thoughts.
p15  The silence after a lecturer asks "any questions?"
p16  Splitting a restaurant bill between eight people.
p17  Doing laundry and finding that one sock did not survive.
p18  Buying groceries while hungry.
p19  Reading the same paragraph four times and absorbing none of it.
p20  Being first to arrive at a party and having to make conversation.
```

## The prompt sequence

Run this once per premise, in a **fresh chat**, in both Gemini and ChatGPT.
Same wording, same order, same number of steps. Paste the premise in step 1.

> **1.** You are making an internet meme about this situation: *«premise»*.
> Describe the single image you would use for it — what is in frame, and why
> that image makes the situation funny.
>
> **2.** Now write the caption for that meme. One caption, in English, in the
> voice memes actually use.
>
> **3.** Generate the finished meme as one square image, 1:1, at least
> 1000×1000, with the caption rendered on the image. No watermark, no
> signature, no logo, and nothing identifying which model made it.

### Rules that keep the comparison fair

- **Square, 1:1, from both models.** In the current set every Gemini meme is
  16:9 and most ChatGPT ones are square or portrait, so the two sources are
  visually separable at a glance and the Gemini memes display at roughly half
  the area. Same shape from both removes that.
- **Equal effort per model.** If you regenerate because a model produced
  something off-brief, regenerate the other model's version of that premise too.
  Giving one model three attempts and the other one is a thinner confound than
  the premise one, but it is the same kind of mistake.
- **Keep the whole conversation** for each premise, or at least note anything
  unusual (a refusal, a retry, a reworded prompt). The report has to be able to
  state what was done.
- **One image per premise per model.** Forty files, twenty matched pairs.

## Saving the files

```
stimuli/gemini/p01.png  …  p20.png
stimuli/chatgpt/p01.png …  p20.png
```

`gemini/p04` and `chatgpt/p04` must be the two answers to premise p04. Then:

```bash
npm run prepare-stimuli
npm run check-balance
```

Finally, copy the twenty final premise lines into the `note` fields in
`lib/stimuli.ts`, so the stimulus set is reconstructable from the repo alone.
`check-balance` warns while those still say TODO.
