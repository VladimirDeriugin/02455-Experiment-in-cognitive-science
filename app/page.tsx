"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  MAX_AGE,
  MIN_AGE,
  STUDY,
  TRIALS_PER_PARTICIPANT,
} from "@/lib/config";
import { clearSession, loadSession, saveSession } from "@/lib/session";

export default function ConsentPage() {
  const router = useRouter();
  const [age, setAge] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resumable, setResumable] = useState(false);

  useEffect(() => {
    const s = loadSession();
    if (s && !s.finished && s.progress < s.trials.length) setResumable(true);
  }, []);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = Number(age);
    if (!Number.isInteger(parsed) || parsed < MIN_AGE || parsed > MAX_AGE) {
      setError(`Please enter your age as a number between ${MIN_AGE} and ${MAX_AGE}.`);
      return;
    }
    if (!consent) {
      setError("Please tick the consent box to take part.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ age: parsed, consent: true }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as {
        participantId: string;
        trials: { trialIndex: number; memeId: string; image: string; caption: string }[];
      };
      saveSession({
        participantId: data.participantId,
        trials: data.trials,
        progress: 0,
        finished: false,
      });
      router.push("/study");
    } catch {
      setError("Could not start the study. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-14">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        {STUDY.title}
      </h1>
      <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
        {STUDY.course} &middot; {STUDY.institution}
      </p>

      {resumable && (
        <div
          className="mt-6 rounded-xl border p-4 text-sm"
          style={{ borderColor: "var(--line)", background: "var(--panel)" }}
        >
          <p className="m-0">You have a run in progress on this device.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => router.push("/study")}
              className="rounded-lg px-3 py-2 font-medium"
              style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
            >
              Continue where I left off
            </button>
            <button
              type="button"
              onClick={() => {
                clearSession();
                setResumable(false);
              }}
              className="rounded-lg border px-3 py-2"
              style={{ borderColor: "var(--line)" }}
            >
              Start over
            </button>
          </div>
        </div>
      )}

      <section
        className="mt-6 rounded-xl border p-5"
        style={{ borderColor: "var(--line)", background: "var(--panel)" }}
      >
        <h2 className="m-0 text-base font-semibold">Before you start</h2>
        <ul
          className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed"
          style={{ color: "var(--ink)" }}
        >
          <li>
            You will see {TRIALS_PER_PARTICIPANT} memes, one at a time. For each one you rate how
            funny you find it and say whether you think the caption was written
            by a person or by an AI.
          </li>
          <li>It takes about {STUDY.approxMinutes} minutes. There are no right or wrong answers.</li>
          <li>
            Participation is anonymous. We record only your age and your
            answers &mdash; no name, no email, no IP address.
          </li>
          <li>
            Taking part is voluntary. You can stop at any time by closing the
            tab, and nothing you have answered will be identifiable as yours.
          </li>
          <li>
            The data is used for a student project on {STUDY.course} and may
            appear, in aggregate, in a course report.
          </li>
          <li>
            Questions? Contact{" "}
            <a
              href={`mailto:${STUDY.contactEmail}`}
              className="underline"
              style={{ color: "var(--accent)" }}
            >
              {STUDY.contactEmail}
            </a>
            .
          </li>
        </ul>
      </section>

      <form onSubmit={start} className="mt-6">
        <label htmlFor="age" className="block text-[15px] font-medium">
          How old are you?
        </label>
        <input
          id="age"
          name="age"
          type="number"
          inputMode="numeric"
          min={MIN_AGE}
          max={MAX_AGE}
          required
          value={age}
          onChange={(e) => setAge(e.target.value)}
          className="mt-2 w-32 rounded-lg border px-3 py-2 outline-none"
          style={{ borderColor: "var(--line)", background: "var(--panel)" }}
          placeholder="e.g. 24"
        />

        <label className="mt-5 flex cursor-pointer items-start gap-3 text-[15px] leading-snug">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0"
          />
          <span>
            I have read the information above, I am taking part voluntarily, and
            I agree to my anonymous answers being used for this study.
          </span>
        </label>

        {error && (
          <p className="mt-4 text-sm" role="alert" style={{ color: "#c4362f" }}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-6 w-full rounded-xl px-4 py-3 text-[15px] font-semibold disabled:opacity-50 sm:w-auto sm:px-8"
          style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
        >
          {busy ? "Starting…" : "I agree — start"}
        </button>
      </form>
    </main>
  );
}
