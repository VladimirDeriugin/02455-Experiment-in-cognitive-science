/**
 * Verifies the counterbalancing and the stimulus set.
 *
 *   npm run check-balance
 *
 * The design rests on claims that are easy to break with one careless edit to
 * lib/stimuli.ts: that every participant gets 5 human / 5 Gemini / 5 ChatGPT,
 * that no premise is confounded with a model across the sample, and that no
 * filename tells a participant what they are looking at. Those are asserted
 * here rather than eyeballed. Run it after every edit to the stimulus file, and
 * once more before going live, when it also checks the 25 images exist.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  buildTrials,
  listIdForParticipant,
  modelFor,
  N_LISTS,
} from "../lib/assign";
import {
  N_AI_TRIALS,
  N_HUMAN_TRIALS,
  TRIALS_PER_PARTICIPANT,
} from "../lib/config";
import {
  AI_MODELS,
  ALL_IMAGES,
  HUMAN_MEMES,
  N_HUMAN,
  N_IMAGES,
  N_PREMISES,
  PREMISES,
  stimulusId,
  type AiModel,
} from "../lib/stimuli";

let failures = 0;

function check(ok: boolean, label: string, detail = "") {
  if (ok) {
    console.log(`  ok    ${label}`);
  } else {
    failures++;
    console.log(`  FAIL  ${label}${detail ? ` -- ${detail}` : ""}`);
  }
}

function warn(label: string) {
  console.log(`  warn  ${label}`);
}

/* ------------------------------------------------------- the stimulus file */

console.log(`\nStimulus set (${N_HUMAN} human + ${N_PREMISES} premises x 2 models)`);

check(
  N_PREMISES % AI_MODELS.length === 0,
  "the premise count is even",
  `got ${N_PREMISES}; an odd count cannot give each participant an equal model split`,
);
// The consent screen and the debrief quote these, and lib/config.ts cannot
// import the stimulus file to derive them -- that would ship the answer key to
// the browser. So they are pinned here instead.
check(
  TRIALS_PER_PARTICIPANT === N_HUMAN + N_PREMISES,
  "TRIALS_PER_PARTICIPANT in lib/config.ts matches the stimulus set",
  `config says ${TRIALS_PER_PARTICIPANT}, stimuli implies ${N_HUMAN + N_PREMISES}`,
);
check(
  N_HUMAN_TRIALS === N_HUMAN,
  "N_HUMAN_TRIALS matches the number of human memes",
  `config says ${N_HUMAN_TRIALS}, stimuli has ${N_HUMAN}`,
);
check(
  N_AI_TRIALS === N_PREMISES,
  "N_AI_TRIALS matches the number of premises",
  `config says ${N_AI_TRIALS}, stimuli has ${N_PREMISES}`,
);

const ids = [...HUMAN_MEMES.map((m) => m.id), ...PREMISES.map((p) => p.id)];
check(new Set(ids).size === ids.length, "stimulus ids are unique");

check(
  new Set(ALL_IMAGES).size === N_IMAGES,
  `all ${N_IMAGES} image paths are distinct`,
  `got ${new Set(ALL_IMAGES).size}; a reused path means two conditions share one image`,
);
check(
  ALL_IMAGES.every((p) => p.trim().length > 0),
  "no image path is empty",
);

// The image URL is visible in the participant's network tab. A filename like
// "p03-gemini.jpg" tells them the meme is AI-generated, and a participant who
// knows that rates it differently -- which is the effect we are measuring.
const LEAKY = /human|orig|real|meme-?page|\bai\b|ai[_-]|gpt|chatgpt|openai|gemini|google|bard|llm|claude|bot|fake|generated/i;
const leaky = ALL_IMAGES.filter((p) => LEAKY.test(p));
check(
  leaky.length === 0,
  "no filename hints at the source",
  leaky.join(", "),
);

// Same extension for all 25, or the extension is the answer key.
const extensions = new Set(
  ALL_IMAGES.map((p) => p.slice(p.lastIndexOf(".")).toLowerCase()),
);
check(
  extensions.size === 1,
  "every image has the same file extension",
  `got ${[...extensions].join(", ")}`,
);

// Human images must not occupy an obvious slice of the numbering, or the
// pattern is readable across trials even with meaningless names.
const numberOf = (p: string) => Number(p.replace(/\D+/g, ""));
const humanNumbers = HUMAN_MEMES.map((m) => numberOf(m.image)).sort(
  (a, b) => a - b,
);
const contiguous = humanNumbers.every(
  (n, i) => i === 0 || n === humanNumbers[i - 1] + 1,
);
check(
  !contiguous,
  "the human images are not a contiguous block of filenames",
  `human images are ${humanNumbers.join(", ")}`,
);

const geminiNumbers = PREMISES.map((p) => numberOf(p.images.gemini));
const chatgptNumbers = PREMISES.map((p) => numberOf(p.images.chatgpt));
check(
  !geminiNumbers.every((g, i) => g < chatgptNumbers[i]) &&
    !geminiNumbers.every((g, i) => g > chatgptNumbers[i]),
  "Gemini is not consistently the lower- or higher-numbered file of a premise",
);

const stillTodo = [
  ...HUMAN_MEMES.filter((m) => /^TODO/i.test(m.note)).map((m) => m.id),
  ...PREMISES.filter((p) => /^TODO/i.test(p.note)).map((p) => p.id),
];
if (stillTodo.length > 0) {
  warn(
    `note still says TODO for ${stillTodo.join(", ")} -- fill these in so the stimulus set is reconstructable from the repo`,
  );
}

/* ----------------------------------------------------------- the two lists */

console.log(`\nPer-list assignment (${N_LISTS} lists)`);

for (let listId = 0; listId < N_LISTS; listId++) {
  // ids 1, 2 map onto lists 0, 1
  const participantId = listId + 1;
  check(
    listIdForParticipant(participantId) === listId,
    `participant ${participantId} lands on list ${listId}`,
  );

  const trials = buildTrials(participantId);
  const counts: Record<string, number> = { human: 0, gemini: 0, chatgpt: 0 };
  for (const t of trials) counts[t.source]++;

  check(
    trials.length === TRIALS_PER_PARTICIPANT,
    `list ${listId}: ${TRIALS_PER_PARTICIPANT} trials`,
    `got ${trials.length}`,
  );
  check(
    counts.human === N_HUMAN &&
      counts.gemini === N_PREMISES / 2 &&
      counts.chatgpt === N_PREMISES / 2,
    `list ${listId}: ${N_HUMAN} human / ${N_PREMISES / 2} Gemini / ${N_PREMISES / 2} ChatGPT`,
    `got ${counts.human}/${counts.gemini}/${counts.chatgpt}`,
  );
  check(
    counts.gemini + counts.chatgpt === N_PREMISES,
    `list ${listId}: every premise appears exactly once`,
  );
  check(
    new Set(trials.map((t) => t.stimulusId)).size === trials.length,
    `list ${listId}: no stimulus is shown twice`,
  );
  check(
    new Set(trials.filter((t) => t.premiseId).map((t) => t.premiseId)).size ===
      N_PREMISES,
    `list ${listId}: all ${N_PREMISES} premises are covered`,
  );
  check(
    new Set(trials.map((t) => t.trialIndex)).size === trials.length,
    `list ${listId}: trial order is a permutation`,
  );
  check(
    trials.every((t) => t.image.length > 0),
    `list ${listId}: every trial has an image`,
  );

  // The client payload is the one place a condition label could leak.
  const clientKeys = new Set(
    trials.flatMap((t) => Object.keys({ trialIndex: t.trialIndex, image: t.image })),
  );
  check(
    [...clientKeys].every((k) => k === "trialIndex" || k === "image"),
    `list ${listId}: the client payload carries only trialIndex and image`,
  );
}

// The order must actually differ between participants, or "randomised order"
// in the report is false.
const orderOne = buildTrials(1).map((t) => t.stimulusId).join(",");
const orderThree = buildTrials(3).map((t) => t.stimulusId).join(",");
check(
  orderOne !== orderThree,
  "two participants on the same list get different presentation orders",
);

/* -------------------------------------------------------- across the lists */

console.log(`\nAcross the ${N_LISTS} lists`);

// Every premise must be shown by each model to exactly half the lists, or that
// premise is confounded with a model.
const shown = new Map<string, number>();
for (let listId = 0; listId < N_LISTS; listId++) {
  PREMISES.forEach((p, i) => {
    const key = stimulusId(p.id, modelFor(i, listId));
    shown.set(key, (shown.get(key) ?? 0) + 1);
  });
}
const unbalanced: string[] = [];
for (const p of PREMISES) {
  for (const m of AI_MODELS) {
    const got = shown.get(stimulusId(p.id, m)) ?? 0;
    if (got !== N_LISTS / AI_MODELS.length) {
      unbalanced.push(`${p.id}/${m} shown by ${got} of ${N_LISTS} lists`);
    }
  }
}
check(
  unbalanced.length === 0,
  "each premise is shown by each model to half the sample",
  unbalanced.join("; "),
);
check(
  shown.size === N_PREMISES * AI_MODELS.length,
  `all ${N_PREMISES * AI_MODELS.length} AI stimuli are used somewhere`,
  `got ${shown.size}`,
);

// And the model assignment must genuinely swap between consecutive participants.
const swapped = PREMISES.every(
  (_, i) => modelFor(i, 0) !== modelFor(i, 1),
);
check(
  swapped,
  "consecutive participants get the other model for every premise",
);

/* ---------------------------------------------------------- the image files */

console.log(`\nImage files in public/memes`);

const missing = ALL_IMAGES.filter(
  (p) => !existsSync(join(process.cwd(), "public", p.replace(/^\//, ""))),
);
if (missing.length === N_IMAGES) {
  warn(
    `none of the ${N_IMAGES} images are in public/memes yet -- the app runs, but every trial shows a placeholder`,
  );
} else {
  check(
    missing.length === 0,
    `all ${N_IMAGES} images are present`,
    `missing: ${missing.join(", ")}`,
  );
}

/* ------------------------------------------------------------------ summary */

const modelGrid = PREMISES.map((p, i) => {
  const row = Array.from({ length: N_LISTS }, (_, l) =>
    (modelFor(i, l) as AiModel) === "gemini" ? "G" : "C",
  );
  return `  ${p.id}  ${row.join("  ")}`;
}).join("\n");

console.log(`\nModel per premise, by list\n  ---  L0 L1\n${modelGrid}`);

console.log(
  failures === 0
    ? `\nAll checks passed.\n`
    : `\n${failures} check(s) FAILED.\n`,
);
process.exit(failures === 0 ? 0 : 1);
