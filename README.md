# Meme humour study — data collection site

A small Next.js app for running an online experiment on whether an LLM can
rewrite generation-coded meme formats into new situations that are (a) as funny
as the human originals and (b) hard to tell apart from human work.

| | |
|---|---|
| IV1 | Caption source: human original vs AI rewrite (within-subject) |
| IV2 | Meme target generation: Gen Z / Millennial / Gen X (within-subject) |
| IV3 | Participant generation, from self-reported age (between-subject) |
| DV1 | Funniness, 1–5 |
| DV2 | Source judgment, human / AI |

Stack: Next.js 16 (App Router) · TypeScript · Tailwind v4 · Neon Postgres · Vercel.

---

## Design: how participants are assigned

20 meme formats × 3 captions (1 human original + 2 AI rewrites) = **60 images**.
Captions are baked into the images, so each format has three image files.

Each participant sees **20 trials — every format exactly once**. Which caption
they get is set by their list, using the rotation in
[`lib/assign.ts`](lib/assign.ts):

```
VARIANT_CYCLE = [human, ai_1, human, ai_2]
variant(memeIndex i, list L) = VARIANT_CYCLE[(i + L) % 4]
```

`human` appears twice in the cycle, so every participant gets **10 human + 5
ai_1 + 5 ai_2** — a 50/50 human/AI base rate. At the natural 1:2 ratio someone
who always answered "AI" would be right 67% of the time, which drags response
bias and muddies *d′*. Across the four lists each of the 60 captions is still
shown to exactly a quarter of the sample.

Lists come from the participant's serial primary key (`list_id = (id - 1) % 4`),
computed in the same SQL statement as the insert — atomic, evenly spread, no
race. Trial **order** is shuffled with a seed derived from that id, so the exact
sequence is reproducible from stored data.

`npm run check-balance` asserts all of this. Run it after every content edit.

---

## Adding the real stimuli

Everything content-related lives in **[`lib/stimuli.ts`](lib/stimuli.ts)** — 20
entries, three image paths each. The paths are **placeholders**; add the 60 real
images before collecting data.

1. Export three images per format into `public/memes/`, one for `human`, `ai_1`
   and `ai_2`.
2. **Filenames must not reveal the variant.** The image URL is visible to every
   participant in their browser's network tab, so `m01-human.jpg` hands them the
   answer to DV2. Use opaque suffixes (`m01a.jpg`, `m01b.jpg`, `m01c.jpg`) and
   vary which letter is the human one from meme to meme — if `a` were always
   human, the pattern is readable across trials. `check-balance` fails on both
   mistakes.
3. Keep `targetGeneration` cycling `genz → millennial → genx` down the array;
   the interleaving is what spreads human/AI evenly across target generations.

### The one thing the app cannot check for you

**Render all 60 images through one pipeline** — identical dimensions, font,
colours, and export settings. The site now only ever sees a URL, so nothing in
the code can detect a mismatch.

This matters more than it sounds. If the human originals are screenshots
collected from the wild (varied resolution, recompression artefacts, whatever
font the original poster used) and the AI rewrites are typeset fresh in a meme
generator, participants will be discriminating on *rendering* rather than on
*writing*. DV2 would then measure image provenance, not authorship, and the
result would not support any claim about AI humour.

Generate the human-caption images the same way you generate the AI ones, from
the same blank template.

Also fill in `contactEmail` in [`lib/config.ts`](lib/config.ts) — the consent and
debrief screens quote it.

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

Without `DATABASE_URL` the pages render but starting a run fails — the database
error is raised on first request, not at build time.

---

## Deploying to Vercel

1. Push to GitHub, then import the repo in Vercel. The Next.js app is the repo
   root, so **leave Root Directory blank** — zero-config detection handles it.
   (The app used to live in a `meme-study/` subfolder; that required a Root
   Directory setting and was a reliable source of 404s, so it was flattened.)
2. Vercel dashboard → **Storage → Neon → Create** (this sets `DATABASE_URL`
   automatically for all environments).
3. Run `lib/schema.sql` in the Neon SQL editor.
4. Add an env var `EXPORT_KEY` — a long random string.
5. Redeploy, then share the production URL. That single link is the whole
   recruitment mechanism; sessions are anonymous and tracked by a generated
   UUID kept in `localStorage`.

---

## Getting the data out

```
https://<your-app>.vercel.app/api/export?key=<EXPORT_KEY>
```

Returns tidy long-format CSV, one row per trial:

`participant_id, age, participant_generation, list_id, consented_at,
completed_at, completed, trial_index, meme_id, format_name, target_generation,
variant, source, funniness, judged_ai, correct, responded_at`

`source` collapses `ai_1`/`ai_2` to `ai` for the main analysis; `variant` keeps
them apart if you want to check whether the two rewrites differ. `correct` is
whether the judgment matched the truth — the basis for hit/false-alarm rates and
*d′*. Filter to `completed = 1` for complete cases.

For ad-hoc queries, connect to Neon directly:

```bash
psql "$DATABASE_URL" -c "SELECT source, target_generation, count(*), round(avg(funniness),2) FROM responses GROUP BY 1,2 ORDER BY 1,2;"
```

---

## Before going live

- [ ] Export all 60 images through one pipeline, with opaque filenames
- [ ] Set `contactEmail` in `lib/config.ts`
- [ ] `npm run check-balance` passes
- [ ] Walk through a full run **on a phone** — that is what most participants use
- [ ] Set `EXPORT_KEY` and confirm `/api/export` downloads
- [ ] Confirm the answer key is not in the client bundle (see below)
- [ ] Wipe pilot data: `TRUNCATE responses, participants RESTART IDENTITY CASCADE;`

## If the deployed URL returns 404

Read the error code, not just the status. `curl -sI https://<app>.vercel.app | grep -i x-vercel-error`:

- `DEPLOYMENT_NOT_FOUND` — nothing is aliased to that hostname; the project has
  never produced a successful production deployment.
- `NOT_FOUND` — a deployment is there but served nothing. That means an empty
  build output, i.e. Vercel built a directory with no `package.json`. Check for a
  duplicate Vercel project imported from the same repo: the one you are watching
  build may not be the one that owns the domain.

A missing database never causes a 404 — pages still return 200 and only
`/api/session` fails, with a 500.

## Keeping the answer key off the client

`lib/stimuli.ts` maps each variant to an image file. It must stay server-side:
`/api/session` sends a participant only their own 20 image URLs, with `variant`
and `source` stripped. The filenames themselves are the other half of this — see
the stimulus section above.

The trap is import reach. The consent page is a client component, so anything it
imports — even one unrelated constant — pulls its whole dependency graph into the
browser bundle. That is why `MIN_AGE`, `MAX_AGE` and `TRIALS_PER_PARTICIPANT`
live in [`lib/config.ts`](lib/config.ts), which imports nothing. Keep it that way.

After any change to the client components, verify:

```bash
npm run build && grep -ril "ai_2" .next/static
```

Any output means the stimulus pool is reaching participants and the human/AI
judgment is compromised.

## Deliberately not collected

Per-trial response time and a meme-exposure covariate were both left out. RT is
a small addition (timestamp at stimulus mount, one extra column) and is the
usual basis for excluding speeders — worth reconsidering before launch, since
there is otherwise no exclusion criterion beyond completion.
