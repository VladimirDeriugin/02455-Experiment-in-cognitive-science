"use client";

import { useState } from "react";

/**
 * The stimulus block: one fixed-size frame that every meme is shown inside.
 *
 * The frame keeps its height across trials. If it resized to each image, the
 * rating buttons would move between trials and participants would mis-tap --
 * and on a phone the scroll position would jump on every Next.
 *
 * Captions are baked into the image, so this component only ever shows an
 * image, which also means nothing here can enforce that the 25 stimuli look
 * alike. That rests entirely on how they were exported. See lib/stimuli.ts.
 *
 * There is deliberately no fade-in. An earlier version held the image at
 * opacity 0 until `onLoad` fired, which left the frame BLANK whenever the
 * browser had the image in cache: the load event had already fired before
 * React attached the handler, so it never arrived. The next trial's image is
 * prefetched by the study page, so that was the common case, not the rare one
 * -- and a participant rating a meme they cannot see is the one failure this
 * app must not have. Showing the image as it decodes is the lesser cost.
 */
export function MemeCard({ image }: { image: string }) {
  // Reset on a new image during render rather than in an effect: an effect
  // would run after the <img> has mounted and could clobber a state change the
  // image itself triggered.
  const [shown, setShown] = useState(image);
  const [broken, setBroken] = useState(false);
  if (shown !== image) {
    setShown(image);
    setBroken(false);
  }

  return (
    <figure
      className="m-0 flex w-full items-center justify-center overflow-hidden rounded-xl border"
      style={{
        borderColor: "var(--line)",
        background: "var(--shade)",
        height: "min(62vh, 520px)",
      }}
    >
      {broken ? (
        <div
          className="px-6 text-center text-sm"
          style={{ color: "var(--muted)" }}
        >
          This image could not be loaded.
          <br />
          <span className="font-mono text-xs">{image}</span>
        </div>
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          key={image}
          src={image}
          alt=""
          className="max-h-full max-w-full object-contain"
          onError={() => setBroken(true)}
        />
      )}
    </figure>
  );
}
