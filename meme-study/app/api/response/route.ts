import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { buildTrials } from "@/lib/assign";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Anything longer than an hour on one meme is a left-open tab, not a reading time. */
const MAX_RT_MS = 60 * 60 * 1000;

/**
 * POST /api/response -- one trial rated.
 *
 * The browser sends the rating and the time it took. Every condition label is
 * recomputed server-side from the participant id and the trial index, so the
 * stored row cannot disagree with what was shown and cannot be forged from the
 * client. The client does not even know the labels.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }

  const { participantId, trialIndex, funniness, rtMs } = (body ?? {}) as {
    participantId?: unknown;
    trialIndex?: unknown;
    funniness?: unknown;
    rtMs?: unknown;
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
  if (typeof trialIndex !== "number" || !Number.isInteger(trialIndex)) {
    return NextResponse.json({ error: "Invalid trial." }, { status: 400 });
  }

  const rt =
    typeof rtMs === "number" && Number.isFinite(rtMs) && rtMs >= 0
      ? Math.min(Math.round(rtMs), MAX_RT_MS)
      : null;

  const found = (await sql()`
    SELECT id FROM participants WHERE public_id = ${participantId}
  `) as { id: number }[];

  if (found.length === 0) {
    return NextResponse.json({ error: "Unknown session." }, { status: 404 });
  }

  const trial = buildTrials(found[0].id)[trialIndex];
  if (!trial) {
    return NextResponse.json({ error: "Invalid trial." }, { status: 400 });
  }

  // A revisited trial or a double-tapped Next overwrites rather than
  // duplicating -- the UNIQUE (participant_id, trial_index) constraint.
  await sql()`
    INSERT INTO responses (
      participant_id, trial_index, stimulus_id, premise_id,
      source, is_ai, funniness, rt_ms
    ) VALUES (
      ${found[0].id}, ${trial.trialIndex}, ${trial.stimulusId}, ${trial.premiseId},
      ${trial.source}, ${trial.source !== "human"}, ${funniness}, ${rt}
    )
    ON CONFLICT (participant_id, trial_index) DO UPDATE
      SET funniness  = EXCLUDED.funniness,
          rt_ms      = EXCLUDED.rt_ms,
          created_at = now()
  `;

  return NextResponse.json({ ok: true });
}
