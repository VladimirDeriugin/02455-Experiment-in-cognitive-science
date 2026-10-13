"""Image normaliser for prepare-stimuli.ts. Not meant to be run by hand.

Reads a JSON job list on stdin, writes JPEGs, prints JSON results on stdout.

Re-encoding rather than copying does two jobs:

  - every stimulus ends up the same format, at the same maximum dimension and
    the same quality, so participants cannot tell the human memes from the AI
    ones by how the picture is rendered;
  - it drops the source metadata. Image generators write provenance into EXIF,
    IPTC and C2PA blocks ("made with ..."), and a participant who opens an
    image in a viewer would otherwise be told which model made it.
"""

import json
import sys

from PIL import Image


def main() -> int:
    spec = json.load(sys.stdin)
    max_dim = spec.get("max_dim", 1080)
    quality = spec.get("quality", 85)

    results = []
    for job in spec["jobs"]:
        with Image.open(job["src"]) as im:
            w_in, h_in = im.size
            # Flatten transparency onto white: a PNG with an alpha channel
            # cannot be saved as JPEG, and "white" is what a meme background
            # effectively is anyway.
            if im.mode in ("RGBA", "LA", "P"):
                im = im.convert("RGBA")
                flat = Image.new("RGB", im.size, (255, 255, 255))
                flat.paste(im, mask=im.split()[-1])
                im = flat
            else:
                im = im.convert("RGB")

            # Only ever downscale. Upscaling a small human meme to match the
            # AI ones would make it visibly softer, which is the confound we
            # are trying to remove.
            if max(im.size) > max_dim:
                im.thumbnail((max_dim, max_dim), Image.LANCZOS)

            im.save(job["dst"], "JPEG", quality=quality, optimize=True)
            w_out, h_out = im.size

        results.append(
            {
                "dst": job["dst"],
                "w_in": w_in,
                "h_in": h_in,
                "w_out": w_out,
                "h_out": h_out,
            }
        )

    json.dump(results, sys.stdout)
    return 0


if __name__ == "__main__":
    sys.exit(main())
