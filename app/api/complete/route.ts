import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** POST /api/complete -- last trial submitted, stamp the participant as done. */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }

  const { participantId } = (body ?? {}) as { participantId?: unknown };
  if (typeof participantId !== "string" || !UUID_RE.test(participantId)) {
    return NextResponse.json({ error: "Unknown session." }, { status: 400 });
  }

  await sql()`
    UPDATE participants
       SET completed_at = now()
     WHERE public_id = ${participantId}
       AND completed_at IS NULL
  `;

  return NextResponse.json({ ok: true });
}
