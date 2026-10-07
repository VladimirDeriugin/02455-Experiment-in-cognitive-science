# AI Humor Generation Pipeline

Image in, ranked Gen Z meme captions out. This is the pipeline from the walkthrough,
rebuilt on Anthropic models: six agents, each with its own prompt, chained so that
every stage sees the output of the ones before it.

```
image ──▶ 1. visual detail extraction ──▶ 2. visual humor ideation
                                                     │
                            ┌────────────────────────┴───────────┐
                            ▼                                    ▼
              3. narrative & conflict                 4. captions from the
                 extrapolation                           visual humor
                            │
                            ▼
              5. captions from the
                 narratives
                            │
                            └──────────▶ 6. Gen Z ranking agent ──▶ top 5
```

## The six agents

| # | Stage | Sees | Returns |
|---|-------|------|---------|
| 1 | Visual detail extraction | the image | subject / action / background / notable details, plus one connected paragraph |
| 2 | Visual humor ideation | the image + stage 1 | humor elements tagged `direct` or `analogous`, plus the core incongruity |
| 3 | Narrative & conflict extrapolation | stages 1–2 + a list of Gen Z experiences | narratives with a title, domain, conflict, and an explicit mapping to the image |
| 4 | Caption generation — visual | stages 1–2 | captions built only from what is in the image |
| 5 | Caption generation — narrative | stages 1–3 | captions that carry an outside situation into the image |
| 6 | Caption ranking | the image + all candidates | every caption scored on humor / relatability / alignment, ranked, filtered, top N selected |

Each stage is a separate API call with its own system prompt. Prompts live in
[pipeline/prompts.py](pipeline/prompts.py); the agents are one spec builder each in
[pipeline/stages.py](pipeline/stages.py).

## Setup

```bash
python -m venv .venv
```

```bash
.venv/Scripts/python.exe -m pip install -r requirements.txt
```

Put your key in `.env` (gitignored). **Never put it in `.env.example`** — that file is a
committed template.

## Running it

The default is batched and cheap: all images, six batch rounds, 50% token cost.

```bash
.venv/Scripts/python.exe -m pipeline.cli meme_without_caption/ --out runs/
```

One image, live, so you watch it happen (costs twice as much per token):

```bash
.venv/Scripts/python.exe -m pipeline.cli meme_without_caption/chess.jpg --live
```

Faithful to the paper — Opus everywhere at high effort, 15 + 15 captions:

```bash
.venv/Scripts/python.exe -m pipeline.cli meme_without_caption/ --preset paper
```

Images already present in `--out` are skipped unless you pass `--overwrite`, so an
interrupted batch resumes. Supported formats: JPEG, PNG, GIF, WebP.

| Flag | Effect |
|------|--------|
| `--preset` | `cheap` (default) or `paper` |
| `--live` | synchronous instead of batched; 2× the token cost |
| `--final` | captions to select per image (default 5) |
| `--effort` | `low`…`max`, overrides the preset for every stage |
| `--model` | overrides the model for every stage |
| `--captions` | candidate captions per strategy |
| `--seed` | seed for the shuffle that anonymises captions before ranking |
| `--poll` | seconds between batch status checks |

## Making it cheaper

The cost work was done against a measured profile, not guesses. Baseline, measured on
one image at 3 + 3 captions:

| Stage | in | out | $ |
|---|---|---|---|
| visual_details | 1,665 | 889 | 0.031 |
| humor_ideation | 2,703 | 840 | 0.035 |
| narratives | 2,937 | 817 | 0.035 |
| visual_captions | 2,673 | 71 | 0.015 |
| narrative_captions | 3,559 | 66 | 0.019 |
| ranking | 2,905 | 1,161 | 0.044 |
| **total** | **16,442** | **3,844** | **0.178** |

**Output is 54% of the cost** at that size, and about two thirds at the full config —
the ranker has to emit a scored entry per candidate. So the levers that matter are the
ones that act on output tokens and on the number of candidates.

What was applied, in order of size:

1. **The Batch API — 50% off every token, at no quality cost.** The chain can't be
   batched per image (stage N needs stage N-1), so the run is batched on the *other*
   axis: six rounds, each holding one request per image. This is the default; `--live`
   opts out. The price is latency — rounds usually finish in minutes, but the only
   guarantee is 24 hours.
2. **Fewer candidates.** You need 5 captions per image, so the paper's 15 + 15 = 30
   candidates is a 6:1 field. The `cheap` preset generates 10 + 10, still 4:1, which
   cuts both caption-stage output and the ranker's input and output.
3. **Shorter ranker output.** `reason` is now capped at a short phrase rather than a
   sentence, and `notes` at two sentences. Across 20 candidates that was the single
   largest block of visible output tokens.
4. **Effort `medium` instead of `high`** on the five Opus stages.
5. **Sonnet 5 for stage 1 only.** Literal description is the one job here that doesn't
   need a frontier model. Every stage that carries the humour stays on Opus.

Two levers were **rejected on measurement**, not skipped:

- **Prompt caching.** Your system prompts measure 235–470 tokens; Opus needs a ≥1024
  token prefix to cache, and the image differs every request. There is no stable
  prefix. Caching would do nothing here.
- **Image downscaling.** Your images are already 700px wide (~850 tokens each). The
  saving is ~3% of the bill and it risks the visual detail that stages 2 and 6 read.

### The honest caveat

There is **no eval**. Items 4 and 5 above trade quality for cost, and without an
outcome check the pipeline cannot tell you whether they cost you anything. They were
applied because you asked for cheap and accepted the risk — not because they were
measured as safe. Items 1–3 cannot reduce caption quality; item 2 narrows the field the
ranker chooses from, which can.

If a batch of captions looks weak, the first thing to try is `--preset paper`, and
compare. That is the comparison this project doesn't have and would need to make any
stronger claim.

## Output

Each run writes `<image-stem>.json` holding every intermediate stage:

```jsonc
{
  "image": "meme_without_caption/chess.jpg",
  "config":  { "stages": { ... }, "n_final": 5, "shuffle_seed": 0 },
  "visual_details":  { "subject": "...", "action": "...", ... },
  "humor_ideation":  { "elements": [ ... ], "core_incongruity": "..." },
  "narratives":      { "narratives": [ { "title": "...", ... } ] },
  "captions": { "visual": [ ... ], "narrative": [ ... ] },
  "ranked": [
    {
      "rank": 1, "caption_id": "C17", "source": "narrative",
      "text": "both sides fully assembled and nobody sending the first message",
      "humor": 8, "relatability": 9, "alignment": 9,
      "mean_score": 8.67, "keep": true, "reason": "..."
    }
  ],
  "final": [ "...", "...", "...", "...", "..." ],   // ← your 5 stimuli
  "kept":  [ ... ],
  "ranking_notes": "...",
  "issues": [],
  "usage": { "tier": "batch", "per_stage": { ... }, "total": { ... } }
}
```

`final` is what you use as stimuli. `usage.tier` says `batch` or `standard` — batch
tokens bill at half rate, which the counts alone don't tell you.

`source` tells you which strategy produced each caption, so you can compare how
visual-humor and narrative-driven captions fare — the paper's claim that you need both
is measurable from this field.

`issues` records anything suspicious rather than swallowing it: a caption agent that
returned the wrong count, a ranker that invented or skipped a caption id, or a final
selection topped up with filtered captions because too few were kept. Empty means clean.

## Three deviations from the paper

**1. Anthropic models throughout.** GPT-4o and the fine-tuned GPT-3.5 are replaced by
Claude. Every call uses adaptive thinking and structured outputs
(`output_config.format`), so each stage returns schema-validated JSON rather than prose
the next stage has to parse.

**2. No fine-tuning — a written style rubric instead.** The paper fine-tunes GPT-3.5 on
80 Instagram comments. The Anthropic API has no first-party equivalent, so the Gen Z
voice is encoded as an explicit rubric in `STYLE_RUBRIC`
([pipeline/prompts.py](pipeline/prompts.py)). This is the weakest point of the port and
the first thing to tune — it is one editable constant driving both caption agents.

**3. The ranker is blind to the caption's source.** Before stage 6 both caption sets are
pooled, shuffled with a fixed seed, and relabelled `C01`…`CNN`. The ranking agent cannot
tell a visual caption from a narrative one, nor infer it from position, so the
comparison between the two strategies isn't biased by the ranker knowing which is which.
The seed is recorded in the output, so a run is reproducible up to model sampling.

## Tests

```bash
.venv/Scripts/python.exe -m pytest tests/ -q
```

41 tests, all offline — stub clients stand in for both the live and batch APIs, so the
suite makes no calls and costs nothing. They cover schema generation, caption
anonymisation, source reattachment, the four ways a ranker response can be malformed,
final selection and its top-up path, the preset invariants, and the batch runner
including per-image failure isolation across rounds.
