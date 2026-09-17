"use client";

import { useState } from "react";

/**
 * Renders one stimulus.
 *
 * Every caption goes through this component in exactly the same typeface and
 * layout, whoever wrote it. That is the point: if human originals arrived as
 * screenshots and AI rewrites were typeset fresh, participants would be judging
 * the rendering rather than the writing.
 *
 * A caption containing "||" is drawn as stacked impact-style lines over the
 * image; otherwise it sits in a card below. `npm run check-balance` enforces
 * that all three variants of a meme use the same shape, so the layout can never
 * differ between conditions.
 */
export function MemeCard({
  image,
  caption,
  memeId,
}: {
  image: string;
  caption: string;
  memeId: string;
}) {
  const [broken, setBroken] = useState(false);
  const segments = caption.includes("||")
    ? caption.split("||").map((s) => s.trim())
    : null;

  return (
    <figure className="m-0">
      <div
        className="relative w-full overflow-hidden rounded-xl border"
        style={{ borderColor: "var(--line)", background: "var(--shade)" }}
      >
        {broken ? (
          <div
            className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 text-center text-sm"
            style={{ color: "var(--muted)" }}
          >
            <span className="font-mono">{memeId}</span>
            <span>image missing — add {image} to public/</span>
          </div>
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={image}
            alt=""
            className="block w-full object-contain"
            style={{ maxHeight: "52vh" }}
            onError={() => setBroken(true)}
          />
        )}

        {segments && !broken && (
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3">
            {segments.map((line, i) => (
              <p key={i} className="m-0 text-center">
                <span
                  className="inline-block uppercase leading-[1.05]"
                  style={{
                    fontFamily: "var(--font-meme)",
                    fontSize: "clamp(1.1rem, 6vw, 2.1rem)",
                    color: "#fff",
                    WebkitTextStroke: "2px #000",
                    paintOrder: "stroke fill",
                    textShadow: "0 2px 6px rgba(0,0,0,.55)",
                    letterSpacing: ".01em",
                  }}
                >
                  {line}
                </span>
              </p>
            ))}
          </div>
        )}
      </div>

      {segments && broken && (
        <figcaption
          className="mt-3 whitespace-pre-line rounded-xl border p-3 text-center text-[15px] uppercase"
          style={{
            borderColor: "var(--line)",
            background: "var(--panel)",
            fontFamily: "var(--font-meme)",
          }}
        >
          {segments.join("\n")}
        </figcaption>
      )}

      {!segments && (
        <figcaption
          className="mt-3 whitespace-pre-line rounded-xl border p-3 text-[15px] leading-snug sm:text-base"
          style={{ borderColor: "var(--line)", background: "var(--panel)" }}
        >
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
