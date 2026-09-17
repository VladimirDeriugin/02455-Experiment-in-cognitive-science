-- Meme humour study -- database schema.
-- Run once in the Neon SQL editor (or: psql "$DATABASE_URL" -f lib/schema.sql).

CREATE TABLE IF NOT EXISTS participants (
  id           SERIAL PRIMARY KEY,
  public_id    UUID        NOT NULL DEFAULT gen_random_uuid(),
  age          INT         NOT NULL,
  generation   TEXT        NOT NULL,   -- genz | millennial | genx | other
  list_id      INT         NOT NULL,   -- 0..3, = (id - 1) % 4
  consented_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  user_agent   TEXT
);

CREATE TABLE IF NOT EXISTS responses (
  id                SERIAL PRIMARY KEY,
  participant_id    INT         NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  trial_index       INT         NOT NULL,
  meme_id           TEXT        NOT NULL,
  target_generation TEXT        NOT NULL,   -- genz | millennial | genx
  variant           TEXT        NOT NULL,   -- human | ai_1 | ai_2
  source            TEXT        NOT NULL,   -- human | ai   (derived from variant)
  funniness         INT         NOT NULL CHECK (funniness BETWEEN 1 AND 5),
  judged_ai         BOOLEAN     NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- lets a resumed or double-clicked trial overwrite rather than duplicate
  UNIQUE (participant_id, trial_index)
);

CREATE INDEX IF NOT EXISTS responses_participant_idx ON responses (participant_id);

-- Condition labels (meme_id, target_generation, variant, source) are
-- denormalised into `responses` on purpose: the CSV export is then a single
-- join, and the result loads straight into R or pandas as tidy long data.
