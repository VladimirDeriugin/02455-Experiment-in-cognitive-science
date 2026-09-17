/**
 * Study-level constants shown to, or enforced on, participants.
 *
 * This file must NOT import from lib/stimuli.ts or lib/assign.ts. The consent
 * page is a client component, so anything it reaches pulls into the browser
 * bundle -- and the stimulus pool contains the answer key (which caption is
 * human and which is AI). Keeping these constants here is what stops a curious
 * participant reading the manipulation out of view-source.
 */
export const STUDY = {
  title: "Memes: what's funny, and who wrote it?",
  course: "02455 Experiment in Cognitive Science",
  institution: "Technical University of Denmark (DTU)",
  /** TODO: replace with the contact address participants should actually use. */
  contactEmail: "DrakonchikVE@gmail.com",
  approxMinutes: 6,
} as const;

/** Must equal MEMES.length -- asserted by `npm run check-balance`. */
export const TRIALS_PER_PARTICIPANT = 20;

export const MIN_AGE = 14;
export const MAX_AGE = 110;
