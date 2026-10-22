# Generative AI humour study — data collection site

A small Next.js app for running the online experiment described in the group's
preliminary report: do human-made memes get higher funniness ratings than fully
AI-generated ones, and does it depend on which model made them.

| | |
|---|---|
| IV | Meme source — human / Gemini / ChatGPT (within-subject, 3 levels) |
| DV | Funniness, 1–5 |
| Covariates | Age, gender |
| Controlled | Presentation order, randomised per participant |

H1 pools Gemini and ChatGPT into one AI mean and compares it with the human
mean. H2 compares the two models against each other. Both are within-subject
contrasts, which is what the power calculation (dz = 0.40, n = 52, 72 with
exclusions) assumes.

Stack: Next.js 16 (App Router) · TypeScript · Tailwind v4 · Neon Postgres · Vercel.

---

## Design: what each participant sees

The stimulus pool is **50 images**: 10 human-made memes, and 20 premises that
were each given to Gemini and to ChatGPT as the same fixed sequence of prompts,
so 40 AI memes.

Each participant rates **30 memes**: all 10 human ones, plus **one** of the two
model versions of each of the 20 premises. Which version comes from their list,
and there are exactly two lists, mirror images of each other:

```
list 0:  p01 Gemini · p02 ChatGPT · p03 Gemini · p04 ChatGPT · …
list 1:  p01 ChatGPT · p02 Gemini · p03 ChatGPT · p04 Gemini · …
```

`list_id = (id - 1) % 2`, taken from the participant's serial primary key in the
same SQL statement as the insert — atomic, strictly alternating, no race when two
people start at once.

Two things follow, and `npm run check-balance` asserts both:

- **Within a participant: 10 human / 10 Gemini / 10 ChatGPT.** The premise count is
  even, so the alternation splits evenly. This is what keeps H1 and H2 paired.
- **Across participants: every premise is shown by Gemini to half the sample and
  by ChatGPT to the other half.** No premise is confounded with a model, and no
  participant ever sees the same joke twice.

Presentation order is shuffled with a seed derived from the participant id, so
the exact sequence is reproducible from stored data.

---

## Adding the real stimuli

You keep the images in three folders named after their source; a script copies
them into the blind filenames the study serves.

```
stimuli/human/     h01 … h10        ->  public/memes/sNN.jpg
stimuli/gemini/    p01 … p20            (scrambled, per lib/stimuli.ts)
stimuli/chatgpt/   p01 … p20
```

```bash
npm run prepare-stimuli   # re-encodes all 50 into public/memes/
npm run check-balance     # fails if anything is missing or leaky
```

`gemini/p04` and `chatgpt/p04` must be the two models' answers to the **same**
premise — that pairing is the whole of H2. See
[`stimuli/README.md`](stimuli/README.md) for the details, including what
`prepare-stimuli` does to the images and why (one rendering pipeline, metadata
stripped).

Also fill in the `note` fields in [`lib/stimuli.ts`](lib/stimuli.ts). They never
reach the browser; they are what makes the stimulus set reconstructable from the
repo — which meme page a human stimulus came from, what each premise was.

**Nothing under `public/` may be named after a source.** The image URL is visible
in the participant's network tab, and knowing a meme is AI-generated changes how
they rate it. That is why the delivered names are meaningless and the mapping
stays server-side.

---

## Local development

```bash
npm install
cp .env.example .env.local   # paste your Neon connection string
npm run dev
```

Then apply the schema once:

```bash
psql "$DATABASE_URL" -f lib/schema.sql
```

(or paste [`lib/schema.sql`](lib/schema.sql) into the Neon SQL editor).

**`lib/schema.sql` starts by dropping both tables.** The previous version of this
study had different conditions, so its rows cannot be pooled with these. Run it
once, deliberately.

Without `DATABASE_URL` the page renders and you can read the consent screen, but
starting a run fails — the database error surfaces on the first request, not at
build time.

---

## Deploying to Vercel

1. Push to GitHub, then import the repo in Vercel. If the Next.js app is not the
   repo root, set **Root Directory** to the folder containing `package.json`.
2. Vercel dashboard → **Storage → Neon → Create**, with the region inside the
   **EU** (the information sheet promises this). Sets `DATABASE_URL` for all
   environments.
3. Run `lib/schema.sql` in the Neon SQL editor.
4. Add an env var `EXPORT_KEY` — a long random string.
5. Redeploy, then share the production URL. That single link is the whole
   recruitment mechanism; sessions are anonymous, identified only by a generated
   UUID that is also shown to the participant as their deletion code.

---

## Getting the data out

```
https://<your-app>.vercel.app/api/export?key=<EXPORT_KEY>              long
https://<your-app>.vercel.app/api/export?key=<EXPORT_KEY>&format=wide  wide
```

**Long** — one row per trial, tidy, the raw truth:

`participant_id, age, gender, list_id, consented_at, completed_at, completed,
n_trials, straightlined, rating_sd, trial_index, stimulus_id, premise_id,
source, is_ai, funniness, rt_ms, responded_at, stimulus_note`

**Wide** — one row per participant, condition means already computed:

`participant_id, age, gender, list_id, completed, n_trials, straightlined,
rating_sd, n_human, n_gemini, n_chatgpt, mean_human, mean_gemini, mean_chatgpt,
mean_ai, median_rt_ms`

Both come from the same rows, so neither commits you to an analysis. The wide
file feeds a repeated-measures ANOVA or the two paired *t*-tests directly; the
long file is what a mixed model is fitted on — `funniness ~ source +
(1 | participant_id) + (1 | stimulus_id)`, with `premise_id` available if you
want to nest the two model versions of a premise.

Columns worth knowing:

- `source` is the three-level IV. `is_ai` is the pooled H1 contrast.
- `stimulus_id` is `h03` / `p07_gemini` / `p07_chatgpt` — the by-stimulus random
  effect. `premise_id` pairs the two model versions across participants.
- `completed` is 0 for anyone who dropped out mid-run. Their answered trials are
  still stored, which is what the information sheet tells participants.
- `straightlined` is 1 when every rating in the session was identical — the
  pre-registered exclusion. The export **flags**, it does not drop: the exclusion
  belongs in the analysis script where it is visible and reversible.
- `rt_ms` is the dwell time on that meme. Not announced to participants, not part
  of any hypothesis, kept as a data-quality signal. If someone stepped back and
  changed an answer, it is the time of the view in which they changed it.

Ad-hoc queries:

```bash
psql "$DATABASE_URL" -c "SELECT source, count(*), round(avg(funniness),2) FROM responses GROUP BY 1 ORDER BY 1;"
```

To honour a deletion request, the participant sends you the code from their
debrief screen:

```bash
psql "$DATABASE_URL" -c "DELETE FROM participants WHERE public_id = '<code>';"
```

(`responses` cascades.)

---

## Before going live

- [ ] All 50 images exported through one pipeline, dropped into `public/memes/`
- [ ] `note` filled in for all 30 entries in `lib/stimuli.ts`
- [ ] `contactEmail` in [`lib/config.ts`](lib/config.ts) is an address you read
- [ ] `npm run check-balance` passes with no warnings
- [ ] Walk through a full run **on a phone** — that is what most participants use
- [ ] `EXPORT_KEY` set, and `/api/export` downloads
- [ ] Neon region is inside the EU
- [ ] Wipe pilot data: `TRUNCATE responses, participants RESTART IDENTITY CASCADE;`

## Keeping the stimulus key off the client

`lib/stimuli.ts` is the answer key and must stay server-side. `/api/session`
sends a participant their 15 image URLs and **nothing else** — no ids, no source,
no premise. `/api/response` recomputes every condition label from the participant
id and the trial index, so what is stored cannot be forged from the browser and
cannot disagree with what was shown.

The trap is import reach. The whole UI is one client component, so anything it
imports lands in the browser bundle. That is why `lib/config.ts` imports nothing
and `lib/stimuli.ts` is never imported from `app/page.tsx`. Keep it that way, and
after any change to the page verify:

```bash
npm run build && grep -ril "/memes/s" .next/static
```

Any output means image paths are in the bundle and the pool is reaching people
who have not seen it yet.

Known and accepted: the **debrief text** is in the bundle, because it is rendered
by the same client component. Someone who reads the JavaScript before starting
can learn that 10 of the 30 are human-made — but not *which* 5, which is the part
that matters.

## Deliberately not collected

Country of birth, named in the report's Appendix A, is not collected: the
methodology and the planned analyses never use it, so asking for it would be
collecting personal data with no purpose. If you put it back in the consent form,
put it back here too.
