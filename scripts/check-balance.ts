/**
 * Verifies the counterbalancing and the stimulus file.
 *
 *   npm run check-balance
 *
 * The whole design rests on the claim that every participant sees each meme
 * once, at a 50/50 human/AI base rate, with conditions spread across target
 * generations. That is asserted here rather than eyeballed. Run it after every
 * edit to lib/stimuli.ts.
 */
import {
  buildTrials,
  listIdForParticipant,
  N_LISTS,
  variantFor,
} from "../lib/assign";
import { TRIALS_PER_PARTICIPANT } from "../lib/config";
import { MEMES, VARIANTS, type Variant } from "../lib/stimuli";

let failures = 0;

function check(ok: boolean, label: string, detail = "") {
  if (ok) {
    console.log(`  ok    ${label}`);
  } else {
    failures++;
    console.log(`  FAIL  ${label}${detail ? ` -- ${detail}` : ""}`);
  }
}

const N = MEMES.length;
const expected: Record<Variant, number> = {
  human: (N / N_LISTS) * 2,
  ai_1: N / N_LISTS,
  ai_2: N / N_LISTS,
};

console.log(`\nStimulus file (${N} memes)`);
check(N % N_LISTS === 0, `meme count is a multiple of ${N_LISTS}`, `got ${N}`);
check(
  new Set(MEMES.map((m) => m.id)).size === N,
  "meme ids are unique",
);
// The consent screen quotes this number and cannot import MEMES -- doing so
// would ship the answer key to the browser. So it is kept in lib/config.ts and
// pinned here instead.
check(
  TRIALS_PER_PARTICIPANT === N,
  "TRIALS_PER_PARTICIPANT in lib/config.ts matches the stimulus count",
  `config says ${TRIALS_PER_PARTICIPANT}, stimuli has ${N}`,
);
const allImages = MEMES.flatMap((m) => VARIANTS.map((v) => m.images[v]));
check(
  new Set(allImages).size === N * VARIANTS.length,
  `all ${N * VARIANTS.length} image paths are unique`,
  `got ${new Set(allImages).size} distinct`,
);

const missingImages = MEMES.filter((m) =>
  VARIANTS.some((v) => !m.images[v]?.trim()),
).map((m) => m.id);
check(
  missingImages.length === 0,
  "every meme has all 3 variant images",
  missingImages.join(", "),
);

// The image URL is visible in the participant's network tab, so a filename
// like "m01-human.jpg" would hand them the answer to DV2.
const leaky = MEMES.filter((m) =>
  VARIANTS.some((v) =>
    /human|orig|real|ai|ai[_-]|gpt|llm|claude|bot|fake/i.test(m.images[v]),
  ),
).map((m) => m.id);
check(
  leaky.length === 0,
  "no filename reveals which variant it is",
  leaky.length ? `leaking: ${leaky.join(", ")}` : "",
);

// If the human image were always the "a" file, the pattern would be readable
// across trials even with opaque names.
const humanSuffix = MEMES.map((m) => {
  const base = m.images.human.split("/").pop() ?? "";
  return base.replace(/\.[^.]+$/, "").slice(-1);
});
check(
  new Set(humanSuffix).size > 1,
  "the human variant is not always the same filename suffix",
  `every human image ends in "${humanSuffix[0]}"`,
);

const cycle = ["genz", "millennial", "genx"] as const;
const offCycle = MEMES.filter((m, i) => m.targetGeneration !== cycle[i % 3]).map(
  (m) => m.id,
);
check(
  offCycle.length === 0,
  "target generations cycle genz -> millennial -> genx",
  offCycle.length ? `out of order: ${offCycle.join(", ")}` : "",
);

console.log(`\nPer-list assignment`);
for (let listId = 0; listId < N_LISTS; listId++) {
  // ids 1..4 map onto lists 0..3
  const participantId = listId + 1;
  check(
    listIdForParticipant(participantId) === listId,
    `participant ${participantId} lands on list ${listId}`,
  );

  const trials = buildTrials(participantId);
  const counts: Record<string, number> = { human: 0, ai_1: 0, ai_2: 0 };
  for (const t of trials) counts[t.variant]++;

  check(trials.length === N, `list ${listId}: ${N} trials`, `got ${trials.length}`);
  check(
    new Set(trials.map((t) => t.memeId)).size === N,
    `list ${listId}: every meme appears exactly once`,
  );
  check(
    counts.human === expected.human &&
      counts.ai_1 === expected.ai_1 &&
      counts.ai_2 === expected.ai_2,
    `list ${listId}: ${expected.human} human / ${expected.ai_1} ai_1 / ${expected.ai_2} ai_2`,
    `got ${counts.human}/${counts.ai_1}/${counts.ai_2}`,
  );
  check(
    counts.human === counts.ai_1 + counts.ai_2,
    `list ${listId}: 50/50 human vs AI base rate`,
  );
  check(
    new Set(trials.map((t) => t.trialIndex)).size === N,
    `list ${listId}: trial order is a permutation`,
  );

  // Every target generation must appear under both sources, or the
  // source x target-generation interaction is unestimable within a list.
  const cells = new Map<string, number>();
  for (const t of trials) {
    const key = `${t.targetGeneration}/${t.source}`;
    cells.set(key, (cells.get(key) ?? 0) + 1);
  }
  const missing = cycle.flatMap((g) =>
    (["human", "ai"] as const)
      .filter((s) => !cells.get(`${g}/${s}`))
      .map((s) => `${g}/${s}`),
  );
  check(
    missing.length === 0,
    `list ${listId}: all target-generation x source cells filled`,
    missing.join(", "),
  );
}

console.log(`\nAcross all ${N_LISTS} lists`);
// Each caption must be shown to the same share of the sample.
const seen = new Map<string, number>();
for (let listId = 0; listId < N_LISTS; listId++) {
  MEMES.forEach((m, i) => {
    const key = `${m.id}:${variantFor(i, listId)}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  });
}
const wrong: string[] = [];
for (const m of MEMES) {
  for (const v of VARIANTS) {
    const want = v === "human" ? 2 : 1;
    const got = seen.get(`${m.id}:${v}`) ?? 0;
    if (got !== want) wrong.push(`${m.id}:${v} seen by ${got}/${N_LISTS} lists, want ${want}`);
  }
}
check(
  wrong.length === 0,
  "every stimulus image is shown to an equal share of participants",
  wrong.slice(0, 5).join("; "),
);
check(
  seen.size === N * VARIANTS.length,
  `all ${N * VARIANTS.length} stimulus images are used somewhere`,
  `got ${seen.size}`,
);

console.log(
  failures === 0
    ? `\nAll checks passed.\n`
    : `\n${failures} check(s) FAILED.\n`,
);
process.exit(failures === 0 ? 0 : 1);
