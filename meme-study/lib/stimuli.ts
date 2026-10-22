/**
 * Stimulus pool for the generative-AI humour study. SERVER ONLY.
 *
 * ============================ HOW TO EDIT ============================
 * 50 images live in `public/memes/`, written there by `npm run prepare-stimuli`
 * from the three source folders in `stimuli/`:
 *
 *   10 human-made memes      -- sourced from popular meme pages, shown to
 *                               every participant
 *   20 premises x 2 models   -- Gemini and ChatGPT given the same fixed
 *                               sequence of prompts, each producing both the
 *                               image and the caption
 *
 * Each participant sees all 10 human memes and ONE version of each of the 20
 * premises (see lib/assign.ts for which), so 30 trials per participant.
 *
 *  1. FILENAMES ARE DELIBERATELY MEANINGLESS. `s01.jpg` .. `s50.jpg`, scrambled
 *     against the mapping below. The image URL is visible to every participant
 *     in their browser's network tab, so `p03-gemini.jpg` would tell them the
 *     meme is AI-generated -- and a participant who knows that rates it
 *     differently (Bower & Steyvers 2021). This file is the key and never
 *     leaves the server.
 *
 *  2. SAME EXTENSION FOR ALL 50. If the human memes were .jpg and the model
 *     output .png, the extension alone would be the answer key.
 *     `npm run check-balance` fails on a mismatch.
 *
 *  3. RENDER ALL 50 THROUGH ONE PIPELINE -- same max width, same format, same
 *     export settings. `prepare-stimuli` does this; do not hand-copy files into
 *     public/memes. If the human memes are screenshots from the wild and the AI
 *     memes are clean model output, participants are rating image quality, not
 *     humour, and H1 measures the wrong thing.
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
  { id: "h01", note: "Tyre-sculpture elephant -- \"Damn that's one tired elephant\". Bored Panda relatable-memes listicle, image 105.", image: "/memes/s06.jpg" },
  { id: "h02", note: "Dashboard warning lights -- \"Me: *stands up really fast* / My entire body:\". Bored Panda image 27; boredpanda.com watermark cropped from the bottom 38 px.", image: "/memes/s11.jpg" },
  { id: "h03", note: "Chicken reaction pair -- \"This how your girl look at you when you telling her a story that involves another girl\". Bored Panda image 37.", image: "/memes/s14.jpg" },
  { id: "h04", note: "Woman in bed on her phone -- \"Me: I'm going to sleep early tonight / Also me at 2am:\". Bored Panda image 5; watermark cropped.", image: "/memes/s21.jpg" },
  { id: "h05", note: "SpongeBob and fish -- \"My dog trying to convince me to give him a bite of my food\". Bored Panda image 57.", image: "/memes/s24.jpg" },
  { id: "h06", note: "Baby Yoda asleep in a hammock -- \"Me after watching 10 minutes of something on Netflix that took me an hour to choose\". Bored Panda image 12; watermark cropped.", image: "/memes/s26.jpg" },
  { id: "h07", note: "Lump of dough held up like a baby -- \"Moms with their newborns: ... / Newborn:\". Bored Panda image 13; watermark cropped.", image: "/memes/s27.jpg" },
  { id: "h08", note: "Shrek scene, man holding a sign reading \"Laugh\" -- \"*serious situation* / My brain:\". Bored Panda image 18.", image: "/memes/s29.jpg" },
  { id: "h09", note: "Squidward dragging himself past police tape -- \"I'm supposed to feel refreshed after waking up from a nap but instead I end up feeling like this\". Bored Panda image 19; watermark cropped.", image: "/memes/s39.jpg" },
  { id: "h10", note: "Arm reaching through a cabinet to block a TV remote -- \"If you grew up with siblings, I don't even have to explain what's going on here\". Bored Panda image 20; watermark cropped.", image: "/memes/s40.jpg" },
] as const;

/**
 * The 20 matched premises. Both models saw the same prompt sequence, so the
 * two images in each entry differ only in which model produced them -- that is
 * what makes H2 a comparison between models rather than between jokes.
 *
 * !! NOT YET TRUE OF THIS SET. The two models were given different premises,
 * !! so `premise_id` is currently a pair slot, not a shared premise. See
 * !! stimuli/PROMPTS.md to regenerate both sets matched.
 */
export const PREMISES: readonly Premise[] = [
  { id: "p01", note: "TODO: premise 1", images: { gemini: "/memes/s32.jpg", chatgpt: "/memes/s33.jpg" } },
  { id: "p02", note: "TODO: premise 2", images: { gemini: "/memes/s31.jpg", chatgpt: "/memes/s08.jpg" } },
  { id: "p03", note: "TODO: premise 3", images: { gemini: "/memes/s03.jpg", chatgpt: "/memes/s22.jpg" } },
  { id: "p04", note: "TODO: premise 4", images: { gemini: "/memes/s18.jpg", chatgpt: "/memes/s02.jpg" } },
  { id: "p05", note: "TODO: premise 5", images: { gemini: "/memes/s42.jpg", chatgpt: "/memes/s49.jpg" } },
  { id: "p06", note: "TODO: premise 6", images: { gemini: "/memes/s25.jpg", chatgpt: "/memes/s05.jpg" } },
  { id: "p07", note: "TODO: premise 7", images: { gemini: "/memes/s46.jpg", chatgpt: "/memes/s30.jpg" } },
  { id: "p08", note: "TODO: premise 8", images: { gemini: "/memes/s28.jpg", chatgpt: "/memes/s41.jpg" } },
  { id: "p09", note: "TODO: premise 9", images: { gemini: "/memes/s43.jpg", chatgpt: "/memes/s47.jpg" } },
  { id: "p10", note: "TODO: premise 10", images: { gemini: "/memes/s34.jpg", chatgpt: "/memes/s48.jpg" } },
  { id: "p11", note: "TODO: premise 11", images: { gemini: "/memes/s17.jpg", chatgpt: "/memes/s10.jpg" } },
  { id: "p12", note: "TODO: premise 12", images: { gemini: "/memes/s36.jpg", chatgpt: "/memes/s07.jpg" } },
  { id: "p13", note: "TODO: premise 13", images: { gemini: "/memes/s20.jpg", chatgpt: "/memes/s37.jpg" } },
  { id: "p14", note: "TODO: premise 14", images: { gemini: "/memes/s13.jpg", chatgpt: "/memes/s45.jpg" } },
  { id: "p15", note: "TODO: premise 15", images: { gemini: "/memes/s09.jpg", chatgpt: "/memes/s35.jpg" } },
  { id: "p16", note: "TODO: premise 16", images: { gemini: "/memes/s01.jpg", chatgpt: "/memes/s50.jpg" } },
  { id: "p17", note: "TODO: premise 17", images: { gemini: "/memes/s15.jpg", chatgpt: "/memes/s16.jpg" } },
  { id: "p18", note: "TODO: premise 18", images: { gemini: "/memes/s04.jpg", chatgpt: "/memes/s12.jpg" } },
  { id: "p19", note: "TODO: premise 19", images: { gemini: "/memes/s19.jpg", chatgpt: "/memes/s38.jpg" } },
  { id: "p20", note: "TODO: premise 20", images: { gemini: "/memes/s23.jpg", chatgpt: "/memes/s44.jpg" } },
] as const;

export const N_HUMAN = HUMAN_MEMES.length; // 10
export const N_PREMISES = PREMISES.length; // 20
export const N_IMAGES = N_HUMAN + N_PREMISES * AI_MODELS.length; // 50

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
