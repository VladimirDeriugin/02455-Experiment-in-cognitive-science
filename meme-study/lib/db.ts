import { neon } from "@neondatabase/serverless";

/**
 * Neon HTTP client. `DATABASE_URL` is injected automatically by the Vercel <->
 * Neon integration in production; locally it comes from .env.local.
 *
 * Lazily constructed so that `next build` does not fail on machines without a
 * database configured -- the error should surface on the first request instead.
 */
let client: ReturnType<typeof neon> | null = null;

export function sql() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error(
        "DATABASE_URL is not set. Copy .env.example to .env.local and paste your Neon connection string.",
      );
    }
    client = neon(url);
  }
  return client;
}
