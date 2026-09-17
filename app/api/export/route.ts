import { timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/db";
import { MEME_BY_ID } from "@/lib/stimuli";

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

interface Row {
  public_id: string;
  age: number;
  participant_generation: string;
  list_id: number;
  consented_at: string;
  completed_at: string | null;
  trial_index: number;
  meme_id: string;
  target_generation: string;
  variant: string;
  source: string;
  funniness: number;
  judged_ai: boolean;
  created_at: string;
}

/**
 * GET /api/export?key=... -- every response as tidy long-format CSV, one row
 * per trial. Guarded by EXPORT_KEY; the endpoint is otherwise public.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!keyMatches(url.searchParams.get("key"))) {
    return new Response("Not found", { status: 404 });
  }

  const rows = (await sql()`
    SELECT p.public_id,
           p.age,
           p.generation AS participant_generation,
           p.list_id,
           p.consented_at,
           p.completed_at,
           r.trial_index,
           r.meme_id,
           r.target_generation,
           r.variant,
           r.source,
           r.funniness,
           r.judged_ai,
           r.created_at
      FROM responses r
      JOIN participants p ON p.id = r.participant_id
     ORDER BY p.id, r.trial_index
  `) as unknown as Row[];

  const header = [
    "participant_id",
    "age",
    "participant_generation",
    "list_id",
    "consented_at",
    "completed_at",
    "completed",
    "trial_index",
    "meme_id",
    "format_name",
    "target_generation",
    "variant",
    "source",
    "funniness",
    "judged_ai",
    "correct",
    "responded_at",
  ];

  const lines = [header.join(",")];
  for (const r of rows) {
    // `correct` = did the participant's human/AI judgement match the truth.
    const correct = r.judged_ai === (r.source === "ai");
    lines.push(
      [
        r.public_id,
        r.age,
        r.participant_generation,
        r.list_id,
        r.consented_at,
        r.completed_at,
        r.completed_at ? 1 : 0,
        r.trial_index,
        r.meme_id,
        MEME_BY_ID.get(r.meme_id)?.formatName ?? "",
        r.target_generation,
        r.variant,
        r.source,
        r.funniness,
        r.judged_ai ? 1 : 0,
        correct ? 1 : 0,
        r.created_at,
      ]
        .map(csvCell)
        .join(","),
    );
  }

  return new Response(lines.join("\n") + "\n", {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="meme-study-${new Date()
        .toISOString()
        .slice(0, 10)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
