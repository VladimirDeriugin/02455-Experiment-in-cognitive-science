"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MemeCard } from "../MemeCard";
import { loadSession, saveSession, type StoredSession } from "@/lib/session";

const SCALE = [1, 2, 3, 4, 5] as const;

export default function StudyPage() {
  const router = useRouter();
  const [session, setSession] = useState<StoredSession | null>(null);
  const [ready, setReady] = useState(false);
  const [funniness, setFunniness] = useState<number | null>(null);
  const [judgedAi, setJudgedAi] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const s = loadSession();
    if (!s || s.finished || s.progress >= s.trials.length) {
      router.replace(s?.finished ? "/done" : "/");
      return;
    }
    setSession(s);
    setReady(true);
  }, [router]);

  const trial = session ? session.trials[session.progress] : null;
  const total = session?.trials.length ?? 0;
  const nextImage = useMemo(
    () => (session ? session.trials[session.progress + 1]?.image : undefined),
    [session],
  );

  // Warm the next image so a slow load never sits between stimulus and rating.
  useEffect(() => {
    if (!nextImage) return;
    const img = new Image();
    img.src = nextImage;
  }, [nextImage]);

  const submit = useCallback(async () => {
    if (!session || !trial || funniness === null || judgedAi === null) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/response", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          participantId: session.participantId,
          trialIndex: trial.trialIndex,
          funniness,
          judgedAi,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));

      const progress = session.progress + 1;
      const finished = progress >= session.trials.length;
      const updated = { ...session, progress, finished };
      saveSession(updated);

      if (finished) {
        await fetch("/api/complete", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ participantId: session.participantId }),
        }).catch(() => {
          // A missing completion stamp costs one flag in the export, not the
          // participant's data. Never strand them on the last trial for it.
        });
        router.push("/done");
        return;
      }

      setSession(updated);
      setFunniness(null);
      setJudgedAi(null);
      setBusy(false);
      window.scrollTo({ top: 0 });
    } catch {
      setError("Could not save that answer. Check your connection and tap Next again.");
      setBusy(false);
    }
  }, [session, trial, funniness, judgedAi, router]);

  if (!ready || !session || !trial) {
    return (
      <main className="mx-auto w-full max-w-xl px-4 py-16">
        <p style={{ color: "var(--muted)" }}>Loading…</p>
      </main>
    );
  }

  const answered = funniness !== null && judgedAi !== null;
  const shown = session.progress + 1;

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
              width: `${(session.progress / total) * 100}%`,
              background: "var(--accent)",
            }}
          />
        </div>
        <span
          className="shrink-0 text-xs tabular-nums"
          style={{ color: "var(--muted)" }}
        >
          {shown} / {total}
        </span>
      </div>

      <div className="mt-5">
        <MemeCard image={trial.image} caption={trial.caption} memeId={trial.memeId} />
      </div>

      <section className="mt-6" role="radiogroup" aria-label="How funny is this?">
        <h2 className="m-0 text-[15px] font-semibold">How funny is this?</h2>
        <div className="mt-2 grid grid-cols-5 gap-2">
          {SCALE.map((n) => {
            const on = funniness === n;
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setFunniness(n)}
                className="rounded-lg border py-3 text-base font-semibold tabular-nums transition-colors"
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
          <span>Not funny at all</span>
          <span>Very funny</span>
        </div>
      </section>

      <section
        className="mt-6"
        role="radiogroup"
        aria-label="Who wrote this caption?"
      >
        <h2 className="m-0 text-[15px] font-semibold">Who wrote this caption?</h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {[
            { label: "A person", value: false },
            { label: "An AI", value: true },
          ].map((opt) => {
            const on = judgedAi === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setJudgedAi(opt.value)}
                className="rounded-lg border py-3 text-[15px] font-semibold transition-colors"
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
      </section>

      {error && (
        <p className="mt-4 text-sm" role="alert" style={{ color: "#c4362f" }}>
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={submit}
        disabled={!answered || busy}
        className="mt-7 w-full rounded-xl px-4 py-3.5 text-[15px] font-semibold transition-opacity disabled:opacity-40"
        style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
      >
        {busy ? "Saving…" : shown === total ? "Finish" : "Next"}
      </button>
      {!answered && (
        <p className="mt-2 text-center text-xs" style={{ color: "var(--muted)" }}>
          Answer both questions to continue.
        </p>
      )}
    </main>
  );
}
