"use client";

import { useEffect, useState } from "react";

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
 */
export function MemeCard({ image }: { image: string }) {
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // The frame is reused across trials, so the state has to be reset per image
  // or the second meme inherits the first one's "loaded".
  useEffect(() => {
    setBroken(false);
    setLoaded(false);
  }, [image]);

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
          className="max-h-full max-w-full object-contain transition-opacity duration-150"
          style={{ opacity: loaded ? 1 : 0 }}
          onLoad={() => setLoaded(true)}
          onError={() => setBroken(true)}
        />
      )}
    </figure>
  );
}
