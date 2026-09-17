import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import {
  buildTrials,
  generationForAge,
  isValidAge,
  toClientTrial,
} from "@/lib/assign";

/**
 * POST /api/session -- consent + age submitted, participant created.
 * Returns the participant's public id and their 20 trials.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }

  const { age, consent } = (body ?? {}) as { age?: unknown; consent?: unknown };

  if (consent !== true) {
    return NextResponse.json({ error: "Consent is required." }, { status: 400 });
  }
  if (!isValidAge(age)) {
    return NextResponse.json({ error: "Please enter a valid age." }, { status: 400 });
  }

  const generation = generationForAge(age);
  const userAgent = req.headers.get("user-agent")?.slice(0, 500) ?? null;

  // The list is a function of the serial id, so it is taken from the sequence
  // in the same statement that inserts the row: evenly spread, and no race
  // between two people pressing Start at the same moment.
  const rows = (await sql()`
    WITH new_id AS (
      SELECT nextval(pg_get_serial_sequence('participants', 'id'))::int AS id
    )
    INSERT INTO participants (id, age, generation, list_id, user_agent)
    SELECT id, ${age}, ${generation}, (id - 1) % 4, ${userAgent} FROM new_id
    RETURNING id, public_id, list_id
  `) as { id: number; public_id: string; list_id: number }[];

  const participant = rows[0];
  const trials = buildTrials(participant.id).map(toClientTrial);

  // `variant` and `source` deliberately stay on the server -- the browser only
  // ever learns the image and the caption text.
  return NextResponse.json({
    participantId: participant.public_id,
    trials,
  });
}
