/**
 * Study-level constants that the participant-facing page is allowed to see.
 *
 * This file must NOT import from lib/stimuli.ts or lib/assign.ts. The whole UI
 * is one client component, so anything it reaches pulls into the browser
 * bundle -- and the stimulus pool is the answer key (which meme came from a
 * human, which from Gemini, which from ChatGPT). Participants are not told the
 * manipulation until the debrief, and `view-source` must not tell them either.
 *
 * Keep this file import-free.
 */
export const STUDY = {
  /** Shown as the page heading. Deliberately does not mention AI. */
  title: "Perception of digital humour",
  course: "02455 Experiment in Cognitive Science",
  institution: "Technical University of Denmark (DTU)",
  contactEmail: "s260213@student.dtu.dk",
  approxMinutes: 8,
} as const;

/**
 * The trial counts, quoted on the consent screen and in the debrief.
 *
 * They are duplicated here rather than imported from lib/stimuli.ts because
 * that file is the answer key and must not reach the browser. That makes them
 * capable of drifting out of step with the real stimulus set, so
 * `npm run check-balance` pins all three against it and fails if they differ.
 */
export const TRIALS_PER_PARTICIPANT = 30;
/** How many of the 30 are human-made, revealed only in the debrief. */
export const N_HUMAN_TRIALS = 10;
/** How many are AI-generated: one model's version of each premise. */
export const N_AI_TRIALS = 20;

/** Inclusion criterion from the report: 18+. 65 is the upper bound we recruit. */
export const MIN_AGE = 18;
export const MAX_AGE = 65;

/**
 * Gender is a covariate in the exploratory models, so it is a closed set --
 * free text would need hand-coding before it could enter a model. "Prefer not
 * to say" is what keeps the question answerable by everyone while still being
 * required, so nobody is dropped for leaving it blank.
 */
export const GENDER_OPTIONS = [
  { value: "woman", label: "Woman" },
  { value: "man", label: "Man" },
  { value: "nonbinary", label: "Non-binary" },
  { value: "undisclosed", label: "Prefer not to say" },
] as const;

export type Gender = (typeof GENDER_OPTIONS)[number]["value"];

export const GENDER_VALUES: readonly string[] = GENDER_OPTIONS.map(
  (o) => o.value,
);

export function isValidGender(value: unknown): value is Gender {
  return typeof value === "string" && GENDER_VALUES.includes(value);
}

export function isValidAge(age: unknown): age is number {
  return (
    typeof age === "number" &&
    Number.isInteger(age) &&
    age >= MIN_AGE &&
    age <= MAX_AGE
  );
}

/** 1-5 Likert, the single DV. */
export const SCALE = [1, 2, 3, 4, 5] as const;
export const SCALE_LOW = "Not funny at all";
export const SCALE_HIGH = "Very funny";
