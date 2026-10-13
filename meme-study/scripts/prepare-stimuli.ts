/**
 * Copies the stimuli you can read into the blind filenames the study serves.
 *
 *   npm run prepare-stimuli
 *
 * You keep your images in three folders named after their source:
 *
 *   stimuli/human/    h01 h02 h03 h04 h05
 *   stimuli/gemini/   p01 .. p10
 *   stimuli/chatgpt/  p01 .. p10
 *
 * and this writes them into public/memes/ as s01.jpg .. s25.jpg, scrambled
 * according to the mapping in lib/stimuli.ts.
 *
 * The indirection is the point. public/ is served to participants, so a folder
 * called "gemini" in the URL would tell every one of them which memes are
 * AI-made before they rate them -- and people rate a joke lower when they know
 * a machine wrote it, which is the effect this study measures. Participants see
 * meaningless names; you work with meaningful ones.
 *
 * Images are re-encoded, not copied: same format, same maximum dimension, same
 * quality for all 25, with the source metadata dropped. See convert_images.py.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  AI_MODELS,
  HUMAN_MEMES,
  PREMISES,
  stimulusId,
  type AiModel,
} from "../lib/stimuli";

const ROOT = process.cwd();
const SOURCE_DIR = resolve(ROOT, "stimuli");
const PUBLIC_DIR = resolve(ROOT, "public");
const ACCEPTED = [".jpg", ".jpeg", ".png", ".webp"];

/** Longest edge of the delivered image, and the JPEG quality. */
const MAX_DIM = 800;
const QUALITY = 85;

interface Job {
  /** What you called it: "human/h01", "gemini/p04". */
  label: string;
  src: string;
  dst: string;
  group: "human" | AiModel;
}

function findSource(folder: string, base: string): string | null {
  for (const ext of ACCEPTED) {
    const p = join(SOURCE_DIR, folder, base + ext);
    if (existsSync(p)) return p;
    const upper = join(SOURCE_DIR, folder, base + ext.toUpperCase());
    if (existsSync(upper)) return upper;
  }
  return null;
}

/** "/memes/s04.jpg" -> "<root>/public/memes/s04.jpg" */
function publicPath(imagePath: string): string {
  return join(PUBLIC_DIR, imagePath.replace(/^\//, ""));
}

const jobs: Job[] = [];
const missing: string[] = [];

for (const meme of HUMAN_MEMES) {
  const src = findSource("human", meme.id);
  if (!src) missing.push(`stimuli/human/${meme.id}.jpg`);
  else
    jobs.push({
      label: `human/${meme.id}`,
      src,
      dst: publicPath(meme.image),
      group: "human",
    });
}

for (const premise of PREMISES) {
  for (const model of AI_MODELS) {
    const src = findSource(model, premise.id);
    if (!src) missing.push(`stimuli/${model}/${premise.id}.jpg`);
    else
      jobs.push({
        label: `${model}/${premise.id}`,
        src,
        dst: publicPath(premise.images[model]),
        group: model,
      });
  }
}

if (!existsSync(SOURCE_DIR)) {
  console.error(
    `\nNo stimuli/ folder. Create it with three subfolders and put your images in:\n` +
      `\n  stimuli/human/    h01 h02 h03 h04 h05` +
      `\n  stimuli/gemini/   p01 .. p10` +
      `\n  stimuli/chatgpt/  p01 .. p10` +
      `\n\nAny of ${ACCEPTED.join(", ")} works.\n`,
  );
  process.exit(1);
}

if (missing.length > 0) {
  console.error(`\n${missing.length} source image(s) not found:\n`);
  for (const m of missing) console.error(`  ${m}`);
  console.error(
    `\nName each file after the stimulus it is: the premise id for the two AI` +
      `\nfolders (the SAME id in both, since they are the same premise), h01..h05` +
      `\nfor the human ones. Extension can be any of ${ACCEPTED.join(", ")}.\n`,
  );
  process.exit(1);
}

// Anything else in those folders is probably a file you meant to include under
// a different name, so say so rather than silently ignoring it.
const expected = new Set(jobs.map((j) => j.src));
for (const folder of ["human", ...AI_MODELS]) {
  const dir = join(SOURCE_DIR, folder);
  if (!existsSync(dir)) continue;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isFile() && !expected.has(p) && !name.startsWith(".")) {
      console.log(`  note  stimuli/${folder}/${name} is not used by any stimulus`);
    }
  }
}

mkdirSync(join(PUBLIC_DIR, "memes"), { recursive: true });

const python = process.env.PYTHON ?? "python";
const run = spawnSync(
  python,
  [join(ROOT, "scripts", "convert_images.py")],
  {
    input: JSON.stringify({
      max_dim: MAX_DIM,
      quality: QUALITY,
      jobs: jobs.map((j) => ({ src: j.src, dst: j.dst })),
    }),
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  },
);

if (run.error || run.status !== 0) {
  console.error(
    `\nCould not run the image converter (${python} scripts/convert_images.py).\n` +
      `It needs Python with Pillow:\n\n  pip install Pillow\n\n` +
      `If your interpreter is called something else, set PYTHON, e.g.\n` +
      `  PYTHON=py npm run prepare-stimuli\n`,
  );
  if (run.stderr) console.error(run.stderr.trim().split("\n").slice(-6).join("\n"));
  process.exit(1);
}

interface Result {
  dst: string;
  w_in: number;
  h_in: number;
  w_out: number;
  h_out: number;
}
const results = JSON.parse(run.stdout) as Result[];
const byDst = new Map(results.map((r) => [r.dst, r]));

console.log(`\nWrote ${results.length} images to public/memes\n`);
console.log("  source            delivered as   size in        size out      KB");
for (const job of jobs) {
  const r = byDst.get(job.dst)!;
  const served = "/" + job.dst.split(/[\\/]/).slice(-2).join("/");
  const kb = (statSync(job.dst).size / 1024).toFixed(0);
  console.log(
    `  ${job.label.padEnd(16)}  ${served.padEnd(13)}  ` +
      `${`${r.w_in}x${r.h_in}`.padEnd(12)}  ${`${r.w_out}x${r.h_out}`.padEnd(11)}  ${kb.padStart(4)}`,
  );
}

// The one confound the app cannot see: if the human memes are systematically
// smaller, softer or heavier than the AI ones, participants can rate the
// rendering instead of the joke. Compare the groups and say so.
function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const groups = new Map<string, { kb: number[]; longest: number[] }>();
for (const job of jobs) {
  const r = byDst.get(job.dst)!;
  const g = groups.get(job.group) ?? { kb: [], longest: [] };
  g.kb.push(statSync(job.dst).size / 1024);
  g.longest.push(Math.max(r.w_out, r.h_out));
  groups.set(job.group, g);
}

console.log(`\nBy source (medians)\n`);
for (const [group, g] of groups) {
  console.log(
    `  ${group.padEnd(9)} ${median(g.longest).toFixed(0).padStart(5)} px longest edge   ${median(g.kb).toFixed(0).padStart(4)} KB`,
  );
}

const human = groups.get("human")!;
const ai = {
  kb: AI_MODELS.flatMap((m) => groups.get(m)?.kb ?? []),
  longest: AI_MODELS.flatMap((m) => groups.get(m)?.longest ?? []),
};

const warnings: string[] = [];

const humanPx = median(human.longest);
const aiPx = median(ai.longest);
if (Math.abs(humanPx - aiPx) / Math.max(humanPx, aiPx) > 0.25) {
  warnings.push(
    `the human memes are delivered at ${humanPx.toFixed(0)} px on the longest edge and the AI\n` +
      `        ones at ${aiPx.toFixed(0)} px. Source images below ${MAX_DIM} px are never upscaled, so\n` +
      `        this gap comes from the originals and participants can see it.`,
  );
}

const humanKb = median(human.kb);
const aiKb = median(ai.kb);
// Compare weight per pixel, or a smaller image is "lighter" for a reason that
// has nothing to do with how it was made.
const humanDensity = humanKb / humanPx ** 2;
const aiDensity = aiKb / aiPx ** 2;
const ratio =
  humanDensity > aiDensity
    ? humanDensity / aiDensity
    : aiDensity / humanDensity;
if (ratio > 2) {
  warnings.push(
    `pixel for pixel the human memes are ${ratio.toFixed(1)}x ${humanDensity > aiDensity ? "heavier" : "lighter"} than the AI ones,\n` +
      `        which usually means one group is a recompressed screenshot and the\n` +
      `        other is clean model output.`,
  );
}

if (warnings.length > 0) {
  console.log("");
  for (const w of warnings) console.log(`  warn  ${w}`);
  console.log(
    `\n        Either way the risk is the same: participants rate the rendering\n` +
      `        instead of the joke. Look at a few side by side before collecting.`,
  );
}

console.log(`\nNow run:  npm run check-balance\n`);
