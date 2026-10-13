# Generating the AI stimuli

The two models must answer the **same ten premises** with the **same prompts**.
That is what makes H2 a comparison between Gemini and ChatGPT rather than a
comparison between two different sets of jokes — if the premises differ, any
rating difference could just be that one set of jokes was better, and the
hypothesis is untestable.

The first attempt did not do this: Gemini produced ten "3 AM / university
burnout" memes and ChatGPT produced ten animal-reaction memes, with no overlap.
Those files are still in `stimuli/gemini/` and `stimuli/chatgpt/` and are
usable as a fallback, but they do not support H2 as written.

## The ten premises

Edit these freely — they are a starting point, not a result. Keep them varied
(the Gemini set failed partly by being ten versions of one theme), relatable to
students, and clear of anything sexist, racist, ageist or otherwise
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

- **Square, 1:1, from both models.** Last time every Gemini meme was 16:9 and
  every ChatGPT one was square, so the two sources were visually separable at a
  glance and the Gemini memes displayed at roughly half the area. Same shape
  from both removes that.
- **Equal effort per model.** If you regenerate because a model produced
  something off-brief, regenerate the other model's version of that premise too.
  Giving one model three attempts and the other one is a thinner confound than
  the premise one, but it is the same kind of mistake.
- **Keep the whole conversation** for each premise, or at least note anything
  unusual (a refusal, a retry, a reworded prompt). The report has to be able to
  state what was done.
- **One image per premise per model.** Twenty files, ten matched pairs.

## Saving the files

```
stimuli/gemini/p01.png  …  p10.png
stimuli/chatgpt/p01.png …  p10.png
```

`gemini/p04` and `chatgpt/p04` must be the two answers to premise p04. Then:

```bash
npm run prepare-stimuli
npm run check-balance
```

Finally, copy the ten final premise lines into the `note` fields in
`lib/stimuli.ts`, so the stimulus set is reconstructable from the repo alone.
`check-balance` warns while those still say TODO.
