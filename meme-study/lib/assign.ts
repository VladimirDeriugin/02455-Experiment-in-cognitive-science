import {
  AI_MODELS,
  HUMAN_MEMES,
  PREMISES,
  stimulusId,
  type AiModel,
  type Source,
} from "./stimuli";

/**
 * Counterbalancing.
 *
 * Every participant rates 15 memes: the same 5 human-made ones, plus ONE of the
 * two model versions of each of the 10 premises.
 *
 * Which version is decided by the participant's list, and there are exactly two
 * lists, which are mirror images of each other:
 *
 *   list 0:  p01 Gemini, p02 ChatGPT, p03 Gemini, p04 ChatGPT, ...
 *   list 1:  p01 ChatGPT, p02 Gemini, p03 ChatGPT, p04 Gemini, ...
 *
 * Two properties fall out of this, and `npm run check-balance` asserts both:
 *
 *  - WITHIN a participant: 5 human / 5 Gemini / 5 ChatGPT, because the number of
 *    premises is even. That is what keeps H1 and H2 within-subject paired
 *    contrasts, which is what the power calculation (dz = 0.40, n = 52) assumes.
 *
 *  - ACROSS participants: every premise is shown by Gemini to half the sample
 *    and by ChatGPT to the other half, so no premise is confounded with a model.
 *    A participant never sees the same premise twice, so nobody is rating the
 *    same joke a second time.
 */
export const N_LISTS = 2;

/**
 * Lists come from the participant's serial primary key rather than from a
 * `SELECT count(*)`, so assignment is atomic and alternates exactly, with no
 * race between two people pressing Start in the same second.
 */
export function listIdForParticipant(participantId: number): number {
  return (participantId - 1) % N_LISTS;
}

/** Which model's version of premise `premiseIndex` a participant on `listId` sees. */
export function modelFor(premiseIndex: number, listId: number): AiModel {
  return AI_MODELS[(premiseIndex + listId) % AI_MODELS.length];
}

/**
 * One trial as sent to the browser: the image and nothing else.
 *
 * No id, no source, no premise. The participant is not told that any of the
 * memes are AI-generated until the debrief, so nothing identifying a condition
 * may cross to the client -- not in the payload, and not in the filename.
 */
export interface ClientTrial {
  trialIndex: number;
  image: string;
}

/** Server-side view of a trial, including everything we store. */
export interface AssignedTrial extends ClientTrial {
  /** "h03" | "p07_gemini" | "p07_chatgpt" -- the `(1 | meme)` grouping. */
  stimulusId: string;
  /** "p07" for AI trials, null for human ones. */
  premiseId: string | null;
  source: Source;
}

/**
 * Deterministic PRNG (mulberry32). Seeding from the participant id means the
 * presentation order can be reconstructed exactly from stored data, and that
 * the server can recompute what trial N was without trusting the client.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], rand: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The full trial list for one participant: 5 human + 10 model-assigned memes,
 * in a fully randomised order so that source is not confounded with position
 * or fatigue.
 *
 * Pure function of the participant id. /api/response calls it again on every
 * submission and takes the condition labels from here, never from the request
 * body, so what lands in the database cannot disagree with what was shown and
 * cannot be tampered with from the browser.
 */
export function buildTrials(participantId: number): AssignedTrial[] {
  const listId = listIdForParticipant(participantId);

  const human = HUMAN_MEMES.map((m) => ({
    stimulusId: m.id,
    premiseId: null,
    source: "human" as Source,
    image: m.image,
  }));

  const ai = PREMISES.map((p, i) => {
    const model = modelFor(i, listId);
    return {
      stimulusId: stimulusId(p.id, model),
      premiseId: p.id,
      source: model as Source,
      image: p.images[model],
    };
  });

  const rand = mulberry32(participantId * 2654435761);
  return shuffled([...human, ...ai], rand).map((t, trialIndex) => ({
    ...t,
    trialIndex,
  }));
}

/** Strip every condition label before anything reaches the browser. */
export function toClientTrial(t: AssignedTrial): ClientTrial {
  return { trialIndex: t.trialIndex, image: t.image };
}
