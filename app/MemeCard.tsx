"use client";

import { useState } from "react";

/**
 * Renders one stimulus.
 *
 * Captions are baked into the image, so this component just shows the image --
 * which also means the app cannot enforce that the three variants of a meme
 * look alike. That now rests entirely on how the images are exported: same
 * pipeline, same dimensions, same font, same compression. See lib/stimuli.ts.
 *
 * The image URL is visible to participants in their browser's network tab, so
 * filenames must not encode the variant.
 */
export function MemeCard({
  image,
  memeId,
}: {
  image: string;
  memeId: string;
}) {
  const [broken, setBroken] = useState(false);

  return (
    <figure className="m-0">
      <div
        className="relative w-full overflow-hidden rounded-xl border"
        style={{ borderColor: "var(--line)", background: "var(--shade)" }}
      >
        {broken ? (
          <div
            className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 px-4 text-center text-sm"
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
            style={{ maxHeight: "58vh" }}
            onError={() => setBroken(true)}
          />
        )}
      </div>
    </figure>
  );
}
