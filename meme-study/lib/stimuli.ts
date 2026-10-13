/**
 * Stimulus pool for the generative-AI humour study. SERVER ONLY.
 *
 * ============================ HOW TO EDIT ============================
 * 25 images live in `public/memes/`:
 *
 *   5  human-made memes      -- sourced from popular meme pages, shown to
 *                               every participant
 *   10 premises x 2 models   -- Gemini and ChatGPT given the same fixed
 *                               sequence of prompts, each producing both the
 *                               image and the caption
 *
 * Each participant sees all 5 human memes and ONE version of each of the 10
 * premises (see lib/assign.ts for which), so 15 trials per participant.
 *
 *  1. FILENAMES ARE DELIBERATELY MEANINGLESS. `s01.jpg` .. `s25.jpg`, scrambled
 *     against the mapping below. The image URL is visible to every participant
 *     in their browser's network tab, so `p03-gemini.jpg` would tell them the
 *     meme is AI-generated -- and a participant who knows that rates it
 *     differently (Bower & Steyvers 2021). This file is the key and never
 *     leaves the server.
 *
 *  2. SAME EXTENSION FOR ALL 25. If the human memes were .jpg and the model
 *     output .png, the extension alone would be the answer key.
 *     `npm run check-balance` fails on a mismatch.
 *
 *  3. RENDER ALL 25 THROUGH ONE PIPELINE -- same max width, same format, same
 *     export settings. If the human memes are screenshots from the wild and the
 *     AI memes are clean model output, participants are rating image quality,
 *     not humour, and H1 measures the wrong thing. The app only ever sees a
 *     URL, so it cannot check this for you.
 *
 *  4. `note` is internal bookkeeping -- it is never sent to the browser. Use it
 *     to record which meme page a human stimulus came from and what the premise
 *     was, so the stimulus set is reconstructable from the repo alone.
 * =====================================================================
 */

/** Analysis-level factor: the one IV, at three levels. */
export type Source = "human" | "gemini" | "chatgpt";

export const AI_MODELS = ["gemini", "chatgpt"] as const;
export type AiModel = (typeof AI_MODELS)[number];

export const SOURCES: readonly Source[] = ["human", "gemini", "chatgpt"];

export const SOURCE_LABELS: Record<Source, string> = {
  human: "Human-made",
  gemini: "Gemini",
  chatgpt: "ChatGPT",
};

export interface HumanMeme {
  /** Stable id written to the database, e.g. "h01". */
  id: string;
  /** Internal only. Never shown, never sent to the browser. */
  note: string;
  image: string;
}

export interface Premise {
  /** Stable id written to the database, e.g. "p01". */
  id: string;
  /** Internal only: the premise / prompt sequence both models were given. */
  note: string;
  /** One baked image per model. This map is the answer key. */
  images: Record<AiModel, string>;
}

/** Shown to every participant, unconditionally. */
export const HUMAN_MEMES: readonly HumanMeme[] = [
  { id: "h01", note: "Tyre-sculpture elephant -- \"Damn that's one tired elephant\". Bored Panda relatable-memes listicle, image 105.", image: "/memes/s04.jpg" },
  { id: "h02", note: "Dashboard warning lights -- \"Me: *stands up really fast* / My entire body:\". Bored Panda image 27; boredpanda.com watermark cropped from the bottom 38 px.", image: "/memes/s09.jpg" },
  { id: "h03", note: "Chicken reaction pair -- \"This how your girl look at you when you telling her a story that involves another girl\". Bored Panda image 37.", image: "/memes/s13.jpg" },
  { id: "h04", note: "Woman in bed on her phone -- \"Me: I'm going to sleep early tonight / Also me at 2am:\". Bored Panda image 5; watermark cropped.", image: "/memes/s18.jpg" },
  { id: "h05", note: "SpongeBob and fish -- \"My dog trying to convince me to give him a bite of my food\". Bored Panda image 57.", image: "/memes/s23.jpg" },
] as const;

/**
 * The 10 matched premises. Both models saw the same prompt sequence, so the
 * two images in each entry differ only in which model produced them -- that is
 * what makes H2 a comparison between models rather than between jokes.
 */
export const PREMISES: readonly Premise[] = [
  {
    id: "p01",
    note: "TODO: premise 1",
    images: { gemini: "/memes/s01.jpg", chatgpt: "/memes/s16.jpg" },
  },
  {
    id: "p02",
    note: "TODO: premise 2",
    images: { gemini: "/memes/s21.jpg", chatgpt: "/memes/s07.jpg" },
  },
  {
    id: "p03",
    note: "TODO: premise 3",
    images: { gemini: "/memes/s11.jpg", chatgpt: "/memes/s25.jpg" },
  },
  {
    id: "p04",
    note: "TODO: premise 4",
    images: { gemini: "/memes/s03.jpg", chatgpt: "/memes/s14.jpg" },
  },
  {
    id: "p05",
    note: "TODO: premise 5",
    images: { gemini: "/memes/s19.jpg", chatgpt: "/memes/s08.jpg" },
  },
  {
    id: "p06",
    note: "TODO: premise 6",
    images: { gemini: "/memes/s24.jpg", chatgpt: "/memes/s02.jpg" },
  },
  {
    id: "p07",
    note: "TODO: premise 7",
    images: { gemini: "/memes/s06.jpg", chatgpt: "/memes/s17.jpg" },
  },
  {
    id: "p08",
    note: "TODO: premise 8",
    images: { gemini: "/memes/s12.jpg", chatgpt: "/memes/s22.jpg" },
  },
  {
    id: "p09",
    note: "TODO: premise 9",
    images: { gemini: "/memes/s15.jpg", chatgpt: "/memes/s05.jpg" },
  },
  {
    id: "p10",
    note: "TODO: premise 10",
    images: { gemini: "/memes/s20.jpg", chatgpt: "/memes/s10.jpg" },
  },
] as const;

export const N_HUMAN = HUMAN_MEMES.length; // 5
export const N_PREMISES = PREMISES.length; // 10
export const N_IMAGES = N_HUMAN + N_PREMISES * AI_MODELS.length; // 25

/**
 * Identifier of one concrete image, used as the grouping variable for the
 * `(1 | meme)` random effect: "h03", "p07_gemini", "p07_chatgpt".
 */
export function stimulusId(premiseId: string, model: AiModel): string {
  return `${premiseId}_${model}`;
}

/** Every image in the pool, flat. Used by check-balance and the export. */
export const ALL_IMAGES: readonly string[] = [
  ...HUMAN_MEMES.map((m) => m.image),
  ...PREMISES.flatMap((p) => AI_MODELS.map((m) => p.images[m])),
];

/** stimulus id -> internal note, for the export's bookkeeping column. */
export const NOTE_BY_STIMULUS: ReadonlyMap<string, string> = new Map([
  ...HUMAN_MEMES.map((m) => [m.id, m.note] as const),
  ...PREMISES.flatMap((p) =>
    AI_MODELS.map((m) => [stimulusId(p.id, m), p.note] as const),
  ),
]);
