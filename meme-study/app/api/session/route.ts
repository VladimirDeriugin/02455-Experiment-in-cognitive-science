import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { isValidAge, isValidGender } from "@/lib/config";
import { buildTrials, N_LISTS, toClientTrial } from "@/lib/assign";

/**
 * POST /api/session -- consent given and demographics submitted; create the
 * participant and hand back their trials.
 *
 * The response contains image URLs and nothing else. `participantId` is the
 * public UUID, which is also the anonymous code shown on the debrief screen.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }

  const { age, gender, consent } = (body ?? {}) as {
    age?: unknown;
    gender?: unknown;
    consent?: unknown;
  };

  if (consent !== true) {
    return NextResponse.json({ error: "Consent is required." }, { status: 400 });
  }
  if (!isValidAge(age)) {
    return NextResponse.json({ error: "Please enter a valid age." }, { status: 400 });
  }
  if (!isValidGender(gender)) {
    return NextResponse.json({ error: "Please choose an option." }, { status: 400 });
  }

  const userAgent = req.headers.get("user-agent")?.slice(0, 500) ?? null;

  // The list is a function of the serial id, so it is taken from the sequence
  // in the same statement that inserts the row: strictly alternating, and no
  // race between two people pressing Start at the same moment.
  const rows = (await sql()`
    WITH new_id AS (
      SELECT nextval(pg_get_serial_sequence('participants', 'id'))::int AS id
    )
    INSERT INTO participants (id, age, gender, list_id, user_agent)
    SELECT id, ${age}, ${gender}, (id - 1) % ${N_LISTS}, ${userAgent} FROM new_id
    RETURNING id, public_id
  `) as { id: number; public_id: string }[];

  const participant = rows[0];

  return NextResponse.json({
    participantId: participant.public_id,
    trials: buildTrials(participant.id).map(toClientTrial),
  });
}
