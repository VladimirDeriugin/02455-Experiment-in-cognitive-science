import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { buildTrials } from "@/lib/assign";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/response -- one trial answered.
 *
 * The browser sends only the answers. Every condition label (meme, variant,
 * source, target generation) is recomputed server-side from the participant id
 * and trial index, so what lands in the database cannot disagree with what was
 * assigned, and cannot be tampered with from the client.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }

  const { participantId, trialIndex, funniness, judgedAi } = (body ?? {}) as {
    participantId?: unknown;
    trialIndex?: unknown;
    funniness?: unknown;
    judgedAi?: unknown;
  };

  if (typeof participantId !== "string" || !UUID_RE.test(participantId)) {
    return NextResponse.json({ error: "Unknown session." }, { status: 400 });
  }
  if (
    typeof funniness !== "number" ||
    !Number.isInteger(funniness) ||
    funniness < 1 ||
    funniness > 5
  ) {
    return NextResponse.json({ error: "Invalid rating." }, { status: 400 });
  }
  if (typeof judgedAi !== "boolean") {
    return NextResponse.json({ error: "Invalid judgement." }, { status: 400 });
  }
  if (typeof trialIndex !== "number" || !Number.isInteger(trialIndex)) {
    return NextResponse.json({ error: "Invalid trial." }, { status: 400 });
  }

  const found = (await sql()`
    SELECT id FROM participants WHERE public_id = ${participantId}
  `) as { id: number }[];

  if (found.length === 0) {
    return NextResponse.json({ error: "Unknown session." }, { status: 404 });
  }

  const trials = buildTrials(found[0].id);
  const trial = trials[trialIndex];
  if (!trial) {
    return NextResponse.json({ error: "Invalid trial." }, { status: 400 });
  }

  // A resumed session or a double-clicked Next overwrites rather than
  // duplicating -- the UNIQUE (participant_id, trial_index) constraint.
  await sql()`
    INSERT INTO responses (
      participant_id, trial_index, meme_id, target_generation,
      variant, source, funniness, judged_ai
    ) VALUES (
      ${found[0].id}, ${trial.trialIndex}, ${trial.memeId}, ${trial.targetGeneration},
      ${trial.variant}, ${trial.source}, ${funniness}, ${judgedAi}
    )
    ON CONFLICT (participant_id, trial_index) DO UPDATE
      SET funniness = EXCLUDED.funniness,
          judged_ai = EXCLUDED.judged_ai,
          created_at = now()
  `;

  return NextResponse.json({ ok: true });
}
