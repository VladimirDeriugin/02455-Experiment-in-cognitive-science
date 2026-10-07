-- Generative AI humour study -- database schema.
--
-- Run ONCE in the Neon SQL editor (or: psql "$DATABASE_URL" -f lib/schema.sql).
--
-- !! THE FIRST STATEMENT DELETES EVERYTHING. !!
-- The previous version of this study had different conditions (caption
-- rewrites, a human/AI judgement, generation targeting), so its rows cannot be
-- pooled with these. Drop the pilot data, then collect fresh.
-- If you ever need to keep old rows, comment the DROP out and rename below.

DROP TABLE IF EXISTS responses;
DROP TABLE IF EXISTS participants;

CREATE TABLE participants (
  id           SERIAL PRIMARY KEY,
  -- The anonymous code shown on the debrief screen. It is what a participant
  -- quotes to request deletion, and the only identifier in the export.
  public_id    UUID        NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  age          INT         NOT NULL CHECK (age BETWEEN 18 AND 65),
  gender       TEXT        NOT NULL CHECK (gender IN ('woman', 'man', 'nonbinary', 'undisclosed')),
  -- 0 or 1, = (id - 1) % 2. Decides which model's version of each premise the
  -- participant saw; see lib/assign.ts.
  list_id      INT         NOT NULL CHECK (list_id IN (0, 1)),
  consented_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  user_agent   TEXT
);

CREATE TABLE responses (
  id             SERIAL PRIMARY KEY,
  participant_id INT         NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  trial_index    INT         NOT NULL,
  -- "h03" | "p07_gemini" | "p07_chatgpt". The grouping variable for a
  -- by-stimulus random effect.
  stimulus_id    TEXT        NOT NULL,
  -- "p07" for AI trials, NULL for human ones. Lets you pair the two model
  -- versions of a premise across participants.
  premise_id     TEXT,
  source         TEXT        NOT NULL CHECK (source IN ('human', 'gemini', 'chatgpt')),
  -- Redundant with source, but it makes the pooled H1 contrast a one-liner.
  is_ai          BOOLEAN     NOT NULL,
  funniness      INT         NOT NULL CHECK (funniness BETWEEN 1 AND 5),
  -- Milliseconds from the meme appearing to the rating being submitted. Not
  -- announced to participants and not part of any hypothesis; kept as a
  -- data-quality signal alongside the straight-lining check.
  rt_ms          INT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- A revisited or double-tapped trial overwrites rather than duplicating.
  UNIQUE (participant_id, trial_index)
);

CREATE INDEX IF NOT EXISTS responses_participant_idx ON responses (participant_id);

-- The condition labels (stimulus_id, premise_id, source, is_ai) are
-- denormalised into `responses` on purpose: the CSV export is then a single
-- join and loads straight into R or pandas as tidy long data.
