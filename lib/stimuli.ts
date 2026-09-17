/**
 * Stimulus pool for the meme humour study.
 *
 * ============================ HOW TO EDIT ============================
 * Captions are baked into the images, so each meme format has THREE image
 * files -- one per caption variant. This is the only file you edit to swap in
 * the real study content.
 *
 *  1. Export three images per format into `public/memes/`, one for each of
 *     `human`, `ai_1`, `ai_2`.
 *
 *  2. FILENAMES MUST NOT REVEAL THE VARIANT. The image URL is visible to any
 *     participant in their browser's network tab, so `m01-human.jpg` would
 *     hand them the answer. Use opaque suffixes (a/b/c) and vary which letter
 *     maps to `human` from meme to meme -- if `a` were always the human one,
 *     the pattern would be readable across trials. `npm run check-balance`
 *     fails if the mapping is uniform.
 *
 *  3. CRITICAL: render all 60 images through ONE pipeline, at identical
 *     dimensions, font, and export settings. If the human originals are
 *     screenshots from the wild and the AI rewrites are typeset fresh,
 *     participants will be detecting the rendering rather than the writing,
 *     and the human/AI judgement (DV2) is measuring the wrong thing.
 *     The app cannot check this for you -- it only ever sees a URL.
 *
 *  4. Keep `targetGeneration` cycling genz -> millennial -> genx down the
 *     array. The counterbalancing in lib/assign.ts relies on this interleaving
 *     to spread human/AI evenly across target generations.
 *
 * !! The paths below are PLACEHOLDERS so the app runs end to end. !!
 * !! Add the 60 real images before collecting data.               !!
 * =====================================================================
 */

export type TargetGeneration = "genz" | "millennial" | "genx";
export type Variant = "human" | "ai_1" | "ai_2";

export const VARIANTS: readonly Variant[] = ["human", "ai_1", "ai_2"] as const;

export const GENERATION_LABELS: Record<TargetGeneration, string> = {
  genz: "Gen Z",
  millennial: "Millennial",
  genx: "Gen X",
};

export interface Meme {
  /** Stable short id, e.g. "m01". Written to the database. */
  id: string;
  /** Internal bookkeeping only -- never shown to participants. */
  formatName: string;
  targetGeneration: TargetGeneration;
  /**
   * One baked image per variant, under public/. The filenames are opaque on
   * purpose: this map is the answer key and stays on the server.
   */
  images: Record<Variant, string>;
}

/** `source` as analysed: the two AI rewrites collapse to one level. */
export function sourceOf(variant: Variant): "human" | "ai" {
  return variant === "human" ? "human" : "ai";
}

export const MEMES: Meme[] = [
  {
    id: "m01",
    formatName: "POV",
    targetGeneration: "genz",
    images: {
      human: "/memes/m01b.jpg",
      ai_1: "/memes/m01c.jpg",
      ai_2: "/memes/m01a.jpg",
    },
  },
  {
    id: "m02",
    formatName: "Distracted Boyfriend",
    targetGeneration: "millennial",
    images: {
      human: "/memes/m02c.jpg",
      ai_1: "/memes/m02a.jpg",
      ai_2: "/memes/m02b.jpg",
    },
  },
  {
    id: "m03",
    formatName: "One Does Not Simply",
    targetGeneration: "genx",
    images: {
      human: "/memes/m03a.jpg",
      ai_1: "/memes/m03c.jpg",
      ai_2: "/memes/m03b.jpg",
    },
  },
  {
    id: "m04",
    formatName: "Nobody: / Me:",
    targetGeneration: "genz",
    images: {
      human: "/memes/m04c.jpg",
      ai_1: "/memes/m04b.jpg",
      ai_2: "/memes/m04a.jpg",
    },
  },
  {
    id: "m05",
    formatName: "Drakeposting",
    targetGeneration: "millennial",
    images: {
      human: "/memes/m05a.jpg",
      ai_1: "/memes/m05b.jpg",
      ai_2: "/memes/m05c.jpg",
    },
  },
  {
    id: "m06",
    formatName: "Condescending Wonka",
    targetGeneration: "genx",
    images: {
      human: "/memes/m06b.jpg",
      ai_1: "/memes/m06a.jpg",
      ai_2: "/memes/m06c.jpg",
    },
  },
  {
    id: "m07",
    formatName: "It's the ___ for me",
    targetGeneration: "genz",
    images: {
      human: "/memes/m07c.jpg",
      ai_1: "/memes/m07a.jpg",
      ai_2: "/memes/m07b.jpg",
    },
  },
  {
    id: "m08",
    formatName: "This Is Fine",
    targetGeneration: "millennial",
    images: {
      human: "/memes/m08a.jpg",
      ai_1: "/memes/m08c.jpg",
      ai_2: "/memes/m08b.jpg",
    },
  },
  {
    id: "m09",
    formatName: "Success Kid",
    targetGeneration: "genx",
    images: {
      human: "/memes/m09b.jpg",
      ai_1: "/memes/m09c.jpg",
      ai_2: "/memes/m09a.jpg",
    },
  },
  {
    id: "m10",
    formatName: "Gigachad",
    targetGeneration: "genz",
    images: {
      human: "/memes/m10c.jpg",
      ai_1: "/memes/m10b.jpg",
      ai_2: "/memes/m10a.jpg",
    },
  },
  {
    id: "m11",
    formatName: "Expanding Brain",
    targetGeneration: "millennial",
    images: {
      human: "/memes/m11a.jpg",
      ai_1: "/memes/m11b.jpg",
      ai_2: "/memes/m11c.jpg",
    },
  },
  {
    id: "m12",
    formatName: "All Your Base",
    targetGeneration: "genx",
    images: {
      human: "/memes/m12c.jpg",
      ai_1: "/memes/m12a.jpg",
      ai_2: "/memes/m12b.jpg",
    },
  },
  {
    id: "m13",
    formatName: "Bro really said",
    targetGeneration: "genz",
    images: {
      human: "/memes/m13b.jpg",
      ai_1: "/memes/m13a.jpg",
      ai_2: "/memes/m13c.jpg",
    },
  },
  {
    id: "m14",
    formatName: "Woman Yelling at a Cat",
    targetGeneration: "millennial",
    images: {
      human: "/memes/m14a.jpg",
      ai_1: "/memes/m14c.jpg",
      ai_2: "/memes/m14b.jpg",
    },
  },
  {
    id: "m15",
    formatName: "Grumpy Cat",
    targetGeneration: "genx",
    images: {
      human: "/memes/m15c.jpg",
      ai_1: "/memes/m15b.jpg",
      ai_2: "/memes/m15a.jpg",
    },
  },
  {
    id: "m16",
    formatName: "This is so ___ coded",
    targetGeneration: "genz",
    images: {
      human: "/memes/m16b.jpg",
      ai_1: "/memes/m16c.jpg",
      ai_2: "/memes/m16a.jpg",
    },
  },
  {
    id: "m17",
    formatName: "Two Buttons",
    targetGeneration: "millennial",
    images: {
      human: "/memes/m17c.jpg",
      ai_1: "/memes/m17a.jpg",
      ai_2: "/memes/m17b.jpg",
    },
  },
  {
    id: "m18",
    formatName: "Ancient Aliens",
    targetGeneration: "genx",
    images: {
      human: "/memes/m18a.jpg",
      ai_1: "/memes/m18b.jpg",
      ai_2: "/memes/m18c.jpg",
    },
  },
  {
    id: "m19",
    formatName: "Me explaining to my mom",
    targetGeneration: "genz",
    images: {
      human: "/memes/m19b.jpg",
      ai_1: "/memes/m19a.jpg",
      ai_2: "/memes/m19c.jpg",
    },
  },
  {
    id: "m20",
    formatName: "Change My Mind",
    targetGeneration: "millennial",
    images: {
      human: "/memes/m20a.jpg",
      ai_1: "/memes/m20c.jpg",
      ai_2: "/memes/m20b.jpg",
    },
  },
];

export const MEME_BY_ID: ReadonlyMap<string, Meme> = new Map(
  MEMES.map((m) => [m.id, m]),
);
