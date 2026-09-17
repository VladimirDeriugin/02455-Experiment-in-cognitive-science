"use client";

import { STUDY } from "@/lib/config";

export default function DonePage() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-12 sm:py-16">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        Thank you — you&apos;re done.
      </h1>

      <section
        className="mt-6 rounded-xl border p-5 text-[15px] leading-relaxed"
        style={{ borderColor: "var(--line)", background: "var(--panel)" }}
      >
        <h2 className="m-0 text-base font-semibold">What this was about</h2>
        <p className="mt-3">
          Every meme format you saw is associated with a particular generation
          &mdash; Gen X, Millennial or Gen Z. For each format we had an original
          caption written by a person, plus new captions written by a large
          language model asked to rewrite that format into a different
          situation.
        </p>
        <p className="mt-3">
          Which version you saw was decided in advance by which list you were
          assigned to, and about half the captions you rated were human-written.
          We are asking two things: are the AI rewrites as funny as the human
          originals, and can people tell them apart &mdash; and does either
          answer depend on the generation a meme is aimed at, or on your own age
          group.
        </p>
        <p className="mt-3">
          We didn&apos;t say this at the start because knowing the ratio would
          change how you answered the second question.
        </p>
        <p className="mt-3">
          Your responses are anonymous and stored without any identifying
          information. If you would like your data removed, or you have any
          questions, contact{" "}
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
        You can close this tab now. If you know someone in a different age
        group, sending them the link genuinely helps &mdash; we need
        participants across all three generations.
      </p>
    </main>
  );
}
