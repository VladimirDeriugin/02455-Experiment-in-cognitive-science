import { timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/db";
import { NOTE_BY_STIMULUS } from "@/lib/stimuli";

export const dynamic = "force-dynamic";

function keyMatches(given: string | null): boolean {
  const expected = process.env.EXPORT_KEY;
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csv(header: readonly string[], rows: unknown[][]): string {
  return (
    [header.join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\n") +
    "\n"
  );
}

function mean(xs: number[]): number | null {
  if (xs.length === 0) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Sample SD. Zero means the participant gave the same rating every time. */
function sd(xs: number[]): number | null {
  if (xs.length < 2) return null;
  const m = mean(xs)!;
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}

function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function round(x: number | null, digits = 3): number | null {
  if (x === null) return null;
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}

interface Row {
  public_id: string;
  age: number;
  gender: string;
  list_id: number;
  consented_at: string;
  completed_at: string | null;
  trial_index: number;
  stimulus_id: string;
  premise_id: string | null;
  source: string;
  is_ai: boolean;
  funniness: number;
  rt_ms: number | null;
  created_at: string;
}

/**
 * GET /api/export?key=...            tidy long format, one row per trial
 * GET /api/export?key=...&format=wide  one row per participant
 *
 * Long is the raw truth and is what any model is fitted on -- a
 * repeated-measures ANOVA on condition means, a mixed model with random
 * intercepts for participant and stimulus, or an ordinal model treating the
 * 1-5 rating as ordered. Nothing here presumes which.
 *
 * Wide is a convenience: the three per-participant condition means already
 * computed, which is the direct input for the two paired contrasts.
 *
 * `straightlined` flags participants who gave the identical rating on all of
 * their trials -- the pre-registered exclusion criterion. The export FLAGS
 * them rather than dropping them, so the exclusion is visible and reversible
 * in the analysis script instead of silently applied here.
 *
 * Guarded by EXPORT_KEY; a wrong or missing key is a 404, not a 403, so the
 * endpoint's existence is not advertised.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!keyMatches(url.searchParams.get("key"))) {
    return new Response("Not found", { status: 404 });
  }
  const wide = url.searchParams.get("format") === "wide";

  const rows = (await sql()`
    SELECT p.public_id,
           p.age,
           p.gender,
           p.list_id,
           p.consented_at,
           p.completed_at,
           r.trial_index,
           r.stimulus_id,
           r.premise_id,
           r.source,
           r.is_ai,
           r.funniness,
           r.rt_ms,
           r.created_at
      FROM responses r
      JOIN participants p ON p.id = r.participant_id
     ORDER BY p.id, r.trial_index
  `) as unknown as Row[];

  // Participant-level summaries, computed once and reused by both formats.
  const byParticipant = new Map<string, Row[]>();
  for (const r of rows) {
    const list = byParticipant.get(r.public_id);
    if (list) list.push(r);
    else byParticipant.set(r.public_id, [r]);
  }

  const summary = new Map<
    string,
    { nTrials: number; ratingSd: number | null; straightlined: 0 | 1 }
  >();
  for (const [id, rs] of byParticipant) {
    const ratings = rs.map((r) => r.funniness);
    summary.set(id, {
      nTrials: rs.length,
      ratingSd: round(sd(ratings)),
      straightlined: new Set(ratings).size === 1 && ratings.length > 1 ? 1 : 0,
    });
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const body = wide
    ? wideCsv(byParticipant, summary)
    : longCsv(rows, summary);

  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="meme-study-${
        wide ? "wide" : "long"
      }-${stamp}.csv"`,
      "cache-control": "no-store",
    },
  });
}

type Summary = Map<
  string,
  { nTrials: number; ratingSd: number | null; straightlined: 0 | 1 }
>;

function longCsv(rows: Row[], summary: Summary): string {
  const header = [
    "participant_id",
    "age",
    "gender",
    "list_id",
    "consented_at",
    "completed_at",
    "completed",
    "n_trials",
    "straightlined",
    "rating_sd",
    "trial_index",
    "stimulus_id",
    "premise_id",
    "source",
    "is_ai",
    "funniness",
    "rt_ms",
    "responded_at",
    "stimulus_note",
  ] as const;

  return csv(
    header,
    rows.map((r) => {
      const s = summary.get(r.public_id)!;
      return [
        r.public_id,
        r.age,
        r.gender,
        r.list_id,
        r.consented_at,
        r.completed_at,
        r.completed_at ? 1 : 0,
        s.nTrials,
        s.straightlined,
        s.ratingSd,
        r.trial_index,
        r.stimulus_id,
        r.premise_id,
        r.source,
        r.is_ai ? 1 : 0,
        r.funniness,
        r.rt_ms,
        r.created_at,
        NOTE_BY_STIMULUS.get(r.stimulus_id) ?? "",
      ];
    }),
  );
}

function wideCsv(byParticipant: Map<string, Row[]>, summary: Summary): string {
  const header = [
    "participant_id",
    "age",
    "gender",
    "list_id",
    "completed",
    "n_trials",
    "straightlined",
    "rating_sd",
    "n_human",
    "n_gemini",
    "n_chatgpt",
    "mean_human",
    "mean_gemini",
    "mean_chatgpt",
    "mean_ai",
    "median_rt_ms",
  ] as const;

  const rows = [...byParticipant].map(([id, rs]) => {
    const s = summary.get(id)!;
    const pick = (src: string) =>
      rs.filter((r) => r.source === src).map((r) => r.funniness);
    const human = pick("human");
    const gemini = pick("gemini");
    const chatgpt = pick("chatgpt");
    const first = rs[0];
    return [
      id,
      first.age,
      first.gender,
      first.list_id,
      first.completed_at ? 1 : 0,
      s.nTrials,
      s.straightlined,
      s.ratingSd,
      human.length,
      gemini.length,
      chatgpt.length,
      round(mean(human)),
      round(mean(gemini)),
      round(mean(chatgpt)),
      // Pooled across the two models, which is the H1 contrast. Averaged over
      // trials, not over the two model means -- the counts are equal by design,
      // so the two agree; this one still behaves if a session is incomplete.
      round(mean([...gemini, ...chatgpt])),
      median(rs.map((r) => r.rt_ms).filter((x): x is number => x !== null)),
    ];
  });

  return csv(header, rows);
}
