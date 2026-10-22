"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MemeCard } from "./MemeCard";
import {
  GENDER_OPTIONS,
  MAX_AGE,
  MIN_AGE,
  N_AI_TRIALS,
  N_HUMAN_TRIALS,
  SCALE,
  SCALE_HIGH,
  SCALE_LOW,
  STUDY,
  TRIALS_PER_PARTICIPANT,
} from "@/lib/config";
import {
  clearSession,
  loadSession,
  newSession,
  saveSession,
  type StoredSession,
} from "@/lib/session";

/**
 * The whole study is this one page.
 *
 * Three phases -- information sheet and consent, the rating block, debrief --
 * swapped in place. There is no route change at any point: the 15 memes are
 * traversed inside one fixed frame, so a participant never waits on a
 * navigation between trials and the layout never jumps.
 *
 * Nothing on this page knows which meme came from where. The server sends image
 * URLs only; see lib/assign.ts.
 */
export default function StudyPage() {
  const [session, setSession] = useState<StoredSession | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setSession(loadSession());
    setHydrated(true);
  }, []);

  const update = useCallback((next: StoredSession) => {
    saveSession(next);
    setSession(next);
  }, []);

  // Render nothing study-specific until localStorage has been read, or a
  // returning participant sees the consent form flash before their run.
  if (!hydrated) {
    return (
      <main className="mx-auto w-full max-w-xl px-4 py-16">
        <p style={{ color: "var(--muted)" }}>Loading…</p>
      </main>
    );
  }

  if (session?.finished) {
    return <Debrief code={session.participantId} />;
  }
  if (session) {
    return <Trials session={session} update={update} />;
  }
  return <Intro onStarted={update} />;
}

/* ------------------------------------------------------------------ intro */

function Intro({ onStarted }: { onStarted: (s: StoredSession) => void }) {
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<string>("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = Number(age);
    if (!Number.isInteger(parsed) || parsed < MIN_AGE || parsed > MAX_AGE) {
      setError(
        `This study is for participants aged ${MIN_AGE} to ${MAX_AGE}. Please enter your age as a number.`,
      );
      return;
    }
    if (!gender) {
      setError("Please choose one of the options.");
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
        body: JSON.stringify({ age: parsed, gender, consent: true }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as {
        participantId: string;
        trials: { trialIndex: number; image: string }[];
      };
      onStarted(newSession(data.participantId, data.trials));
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

      <section
        className="mt-6 rounded-xl border p-5"
        style={{ borderColor: "var(--line)", background: "var(--panel)" }}
      >
        <h2 className="m-0 text-base font-semibold">Information sheet</h2>
        <ul
          className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed"
          style={{ color: "var(--ink)" }}
        >
          <li>
            <strong>What this is.</strong> A student research project on how
            people perceive humour in internet memes, run as part of{" "}
            {STUDY.course} at {STUDY.institution}.
          </li>
          <li>
            <strong>What you will do.</strong> You will see{" "}
            {TRIALS_PER_PARTICIPANT} memes, one at a time, and rate how funny you
            find each one on a scale from 1 to 5. There are no right or wrong
            answers. It takes about {STUDY.approxMinutes} minutes.
          </li>
          <li>
            <strong>Who can take part.</strong> Anyone aged {MIN_AGE}&ndash;
            {MAX_AGE} who can read informal English.
          </li>
          <li>
            <strong>Content.</strong> All memes were screened in advance to
            exclude sexist, racist, ageist or otherwise discriminatory content.
          </li>
          <li>
            <strong>What we record.</strong> Your age, your gender and your
            ratings. We do <em>not</em> collect your name, email address or IP
            address, and there is no way to link your answers back to you.
          </li>
          <li>
            <strong>Where the data is stored.</strong> In a Postgres database
            hosted inside the European Union, in line with the GDPR. Only the
            student research team and the course staff have access, and the data
            is deleted when the course ends.
          </li>
          <li>
            <strong>Taking part is voluntary.</strong> You can stop at any time
            by closing this tab, without giving a reason. Your answers are saved
            as you go, so ratings you have already given stay in the dataset
            &mdash; marked as an unfinished session and excluded from the
            analysis.
          </li>
          <li>
            <strong>Withdrawing afterwards.</strong> At the end you are given an
            anonymous code. Send it to{" "}
            <a
              href={`mailto:${STUDY.contactEmail}`}
              className="underline"
              style={{ color: "var(--accent)" }}
            >
              {STUDY.contactEmail}
            </a>{" "}
            and we will delete your data. Without the code we cannot find it,
            because nothing else identifies you.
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

        <fieldset className="mt-6 border-0 p-0">
          <legend className="text-[15px] font-medium">
            What is your gender?
          </legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {GENDER_OPTIONS.map((opt) => {
              const on = gender === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setGender(opt.value)}
                  className="rounded-lg border px-3 py-2.5 text-[15px] font-medium transition-colors"
                  style={{
                    borderColor: on ? "var(--accent)" : "var(--line)",
                    background: on ? "var(--accent)" : "var(--panel)",
                    color: on ? "var(--accent-ink)" : "var(--ink)",
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <label className="mt-6 flex cursor-pointer items-start gap-3 text-[15px] leading-snug">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0"
          />
          <span>
            I have read and understood the information above. I am at least{" "}
            {MIN_AGE} years old, I am taking part voluntarily, I understand that
            I may withdraw at any time by closing my browser, and I agree to my
            anonymous answers being used for this study.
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

/* ----------------------------------------------------------------- trials */

function Trials({
  session,
  update,
}: {
  session: StoredSession;
  update: (s: StoredSession) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = session.trials.length;
  const position = Math.min(session.position, total - 1);
  const trial = session.trials[position];
  const rating = session.ratings[position];
  const isLast = position === total - 1;

  // Dwell time on the meme currently on screen. Reset whenever the trial
  // changes, so it measures this view rather than the whole session.
  const shownAt = useRef<number>(Date.now());
  useEffect(() => {
    shownAt.current = Date.now();
  }, [position]);

  // Warm the next image so a slow load never sits between stimulus and rating.
  const nextImage = useMemo(
    () => session.trials[position + 1]?.image,
    [session.trials, position],
  );
  useEffect(() => {
    if (!nextImage) return;
    const img = new window.Image();
    img.src = nextImage;
  }, [nextImage]);

  function choose(value: number) {
    const ratings = [...session.ratings];
    ratings[position] = value;
    update({ ...session, ratings });
  }

  const advance = useCallback(async () => {
    if (rating === null) return;
    setError(null);

    // Only talk to the server when this rating is new or changed. Stepping back
    // and forward through answered trials should not re-post, which would
    // overwrite a considered reading time with a half-second glance.
    const needsSave = session.saved[position] !== rating;

    if (needsSave) {
      setBusy(true);
      try {
        const res = await fetch("/api/response", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            participantId: session.participantId,
            trialIndex: trial.trialIndex,
            funniness: rating,
            rtMs: Date.now() - shownAt.current,
          }),
        });
        if (!res.ok) throw new Error(String(res.status));
      } catch {
        setError(
          "Could not save that answer. Check your connection and tap again.",
        );
        setBusy(false);
        return;
      }
    }

    const saved = [...session.saved];
    saved[position] = rating;

    if (isLast) {
      update({ ...session, saved, finished: true });
      fetch("/api/complete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ participantId: session.participantId }),
      }).catch(() => {
        // A missing completion stamp costs one flag in the export, not the
        // participant's data. Never strand them on the last trial for it.
      });
      return;
    }

    update({ ...session, saved, position: position + 1 });
    setBusy(false);
    window.scrollTo({ top: 0 });
  }, [rating, session, position, trial, isLast, update]);

  function back() {
    if (position === 0) return;
    update({ ...session, position: position - 1 });
    window.scrollTo({ top: 0 });
  }

  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-10 pt-5">
      <div className="flex items-center gap-3">
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-full"
          style={{ background: "var(--line)" }}
        >
          <div
            className="h-full rounded-full transition-[width] duration-300"
            style={{
              width: `${(position / total) * 100}%`,
              background: "var(--accent)",
            }}
          />
        </div>
        <span
          className="shrink-0 text-xs tabular-nums"
          style={{ color: "var(--muted)" }}
        >
          {position + 1} / {total}
        </span>
      </div>

      <div className="mt-4">
        <MemeCard image={trial.image} />
      </div>

      <section
        className="mt-5"
        role="radiogroup"
        aria-label="How funny is this meme?"
      >
        <h2 className="m-0 text-[15px] font-semibold">
          How funny is this meme?
        </h2>
        <div className="mt-2 grid grid-cols-5 gap-2">
          {SCALE.map((n) => {
            const on = rating === n;
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => choose(n)}
                className="rounded-lg border py-3.5 text-base font-semibold tabular-nums transition-colors"
                style={{
                  borderColor: on ? "var(--accent)" : "var(--line)",
                  background: on ? "var(--accent)" : "var(--panel)",
                  color: on ? "var(--accent-ink)" : "var(--ink)",
                }}
              >
                {n}
              </button>
            );
          })}
        </div>
        <div
          className="mt-1.5 flex justify-between text-xs"
          style={{ color: "var(--muted)" }}
        >
          <span>1 &mdash; {SCALE_LOW}</span>
          <span>5 &mdash; {SCALE_HIGH}</span>
        </div>
      </section>

      {error && (
        <p className="mt-4 text-sm" role="alert" style={{ color: "#c4362f" }}>
          {error}
        </p>
      )}

      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={back}
          disabled={position === 0 || busy}
          className="rounded-xl border px-4 py-3.5 text-[15px] font-medium disabled:opacity-30"
          style={{ borderColor: "var(--line)", background: "var(--panel)" }}
        >
          Back
        </button>
        <button
          type="button"
          onClick={advance}
          disabled={rating === null || busy}
          className="flex-1 rounded-xl px-4 py-3.5 text-[15px] font-semibold transition-opacity disabled:opacity-40"
          style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
        >
          {busy ? "Saving…" : isLast ? "Finish" : "Next"}
        </button>
      </div>
      {rating === null && (
        <p
          className="mt-2 text-center text-xs"
          style={{ color: "var(--muted)" }}
        >
          Pick a rating to continue.
        </p>
      )}
    </main>
  );
}

/* ---------------------------------------------------------------- debrief */

function Debrief({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (http, or an old browser): the code is on screen and
      // selectable, which is all the participant actually needs.
    }
  }

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-12 sm:py-16">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        Thank you &mdash; you&apos;re done.
      </h1>

      <section
        className="mt-6 rounded-xl border p-5 text-[15px] leading-relaxed"
        style={{ borderColor: "var(--line)", background: "var(--panel)" }}
      >
        <h2 className="m-0 text-base font-semibold">What this was about</h2>
        <p className="mt-3">
          Of the {TRIALS_PER_PARTICIPANT} memes you just rated,{" "}
          {N_HUMAN_TRIALS} were made by people and taken from popular meme
          pages. The other {N_AI_TRIALS} were generated entirely by AI &mdash;
          both the image and the caption &mdash; by two different models, Google
          Gemini and OpenAI ChatGPT, each given exactly the same set of
          instructions.
        </p>
        <p className="mt-3">
          We are asking two things: are AI-generated memes rated as funny as
          human-made ones, and does it matter which model made them. Which
          model&apos;s version you saw of each idea was decided in advance by
          alternating between participants, so both models are judged on the same
          material.
        </p>
        <p className="mt-3">
          We did not tell you this at the start on purpose. People rate a joke
          lower when they know a machine wrote it, so knowing which memes were
          AI-generated would have changed the ratings we were trying to measure.
          Nothing else about the study was withheld.
        </p>
      </section>

      <section
        className="mt-5 rounded-xl border p-5"
        style={{ borderColor: "var(--line)", background: "var(--panel)" }}
      >
        <h2 className="m-0 text-base font-semibold">Your anonymous code</h2>
        <p className="mt-2 text-[15px] leading-relaxed">
          This is the only thing that links to your answers. Keep it if you might
          want your data deleted later &mdash; we cannot find it without the
          code.
        </p>
        <p
          className="mt-3 select-all break-all rounded-lg border p-3 font-mono text-[13px]"
          style={{ borderColor: "var(--line)", background: "var(--shade)" }}
        >
          {code}
        </p>
        <button
          type="button"
          onClick={copy}
          className="mt-3 rounded-lg border px-3 py-2 text-sm font-medium"
          style={{ borderColor: "var(--line)", background: "var(--panel)" }}
        >
          {copied ? "Copied" : "Copy code"}
        </button>
        <p className="mt-4 text-[15px] leading-relaxed">
          Questions, or want your data removed? Email{" "}
          <a
            href={`mailto:${STUDY.contactEmail}`}
            className="underline"
            style={{ color: "var(--accent)" }}
          >
            {STUDY.contactEmail}
          </a>
          .
        </p>
        <p className="mt-4 text-sm" style={{ color: "var(--muted)" }}>
          {STUDY.course} &middot; {STUDY.institution}
        </p>
      </section>

      <p className="mt-6 text-[15px]">
        You can close this tab now. Sending the link to someone else genuinely
        helps &mdash; we need about 72 participants.
      </p>
      <button
        type="button"
        onClick={() => {
          clearSession();
          window.location.reload();
        }}
        className="mt-6 text-sm underline"
        style={{ color: "var(--muted)" }}
      >
        Clear this device so someone else can take part
      </button>
    </main>
  );
}
