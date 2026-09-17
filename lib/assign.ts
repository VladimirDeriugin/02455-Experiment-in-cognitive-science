import { MAX_AGE, MIN_AGE } from "./config";
import {
  MEMES,
  sourceOf,
  type Meme,
  type TargetGeneration,
  type Variant,
} from "./stimuli";

/**
 * Counterbalancing for the meme humour study.
 *
 * Each participant sees every one of the 20 meme formats exactly once. Which
 * of the three captions they see is determined by the list they are on.
 *
 * The cycle below contains `human` TWICE, so with 20 memes and 4 lists every
 * participant gets 10 human + 5 ai_1 + 5 ai_2 -- a 50/50 human/AI base rate.
 * That matters for DV2: at the natural 1:2 ratio a participant who always
 * answered "AI" would be right 67% of the time, which drags response bias and
 * muddies d'. Across participants each of the 60 captions is still shown to
 * exactly one quarter of the sample.
 */
const VARIANT_CYCLE: readonly Variant[] = [
  "human",
  "ai_1",
  "human",
  "ai_2",
] as const;

export const N_LISTS = VARIANT_CYCLE.length; // 4

/** Which caption of meme `memeIndex` a participant on `listId` sees. */
export function variantFor(memeIndex: number, listId: number): Variant {
  return VARIANT_CYCLE[(memeIndex + listId) % N_LISTS];
}

/**
 * Lists are derived from the participant's serial primary key rather than from
 * a `SELECT count(*)`, so assignment is atomic and evenly spread with no race
 * between two people starting at the same moment.
 */
export function listIdForParticipant(participantId: number): number {
  return (participantId - 1) % N_LISTS;
}

/** One stimulus as sent to the browser. Caption text included; variant is not. */
export interface Trial {
  trialIndex: number;
  memeId: string;
  image: string;
  caption: string;
}

/** Server-side view of a trial, including the condition labels we store. */
export interface AssignedTrial extends Trial {
  variant: Variant;
  source: "human" | "ai";
  targetGeneration: TargetGeneration;
  formatName: string;
}

/**
 * Deterministic PRNG (mulberry32). Seeding from the participant id means the
 * trial order can be reconstructed exactly from stored data during analysis.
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
 * The full trial list for a participant: every meme once, caption picked by
 * list, presentation order shuffled with a seed derived from the participant id.
 */
export function buildTrials(participantId: number): AssignedTrial[] {
  const listId = listIdForParticipant(participantId);
  const assigned = MEMES.map((meme: Meme, i: number) => {
    const variant = variantFor(i, listId);
    return {
      memeId: meme.id,
      image: meme.image,
      caption: meme.captions[variant],
      variant,
      source: sourceOf(variant),
      targetGeneration: meme.targetGeneration,
      formatName: meme.formatName,
    };
  });

  const rand = mulberry32(participantId * 2654435761);
  return shuffled(assigned, rand).map((t, trialIndex) => ({
    ...t,
    trialIndex,
  }));
}

/** Strip the condition labels before anything reaches the browser. */
export function toClientTrial(t: AssignedTrial): Trial {
  return {
    trialIndex: t.trialIndex,
    memeId: t.memeId,
    image: t.image,
    caption: t.caption,
  };
}

export type ParticipantGeneration = TargetGeneration | "other";

/**
 * Self-reported age -> generation, for a study run in 2026.
 *   Gen Z       born 1997-2012 -> 14-29
 *   Millennial  born 1981-1996 -> 30-45
 *   Gen X       born 1965-1980 -> 46-61
 *
 * Ages outside that span are labelled "other". Those participants are still
 * allowed to take part -- turning someone away mid-flow costs goodwill and
 * gains nothing -- and are simply excluded when analysing IV3.
 */
export const STUDY_YEAR = 2026;

export function generationForAge(age: number): ParticipantGeneration {
  if (age >= 14 && age <= 29) return "genz";
  if (age >= 30 && age <= 45) return "millennial";
  if (age >= 46 && age <= 61) return "genx";
  return "other";
}

export function isValidAge(age: unknown): age is number {
  return (
    typeof age === "number" &&
    Number.isInteger(age) &&
    age >= MIN_AGE &&
    age <= MAX_AGE
  );
}
