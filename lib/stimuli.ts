/**
 * Stimulus pool for the meme humour study.
 *
 * ============================ HOW TO EDIT ============================
 * This is the ONLY file you need to touch to swap in the real study
 * content. Nothing else in the app hard-codes captions or image names.
 *
 *  1. Put one image per meme FORMAT in `public/memes/` (m01.jpg ... m20.jpg).
 *     One image per format -- NOT one per caption.
 *
 *  2. Fill in the three captions per format:
 *       human -> the original human caption
 *       ai_1  -> first AI rewrite
 *       ai_2  -> second AI rewrite
 *
 *  3. IMPORTANT: never bake caption text into the image file. The site
 *     renders all three variants in an identical typeface and layout. If
 *     the human original were a screenshot and the AI rewrites were typeset
 *     fresh, participants would be detecting the *rendering* rather than the
 *     *writing*, and the human/AI judgement (DV2) would be confounded.
 *
 *  4. Keep `targetGeneration` cycling genz -> millennial -> genx down the
 *     array. The counterbalancing in lib/assign.ts relies on this
 *     interleaving to spread human/AI evenly across target generations.
 *     `npm run check-balance` verifies it.
 *
 *  5. A caption may contain "||" to split it into stacked impact-text lines
 *     overlaid on the image (e.g. "ONE DOES NOT SIMPLY||WALK INTO MORDOR").
 *     Without "||" the caption is rendered in a card below the image.
 *
 * !! The captions below are PLACEHOLDERS so the app runs end to end. !!
 * !! Replace all 60 before collecting real data.                    !!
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
  /** Path under public/, e.g. "/memes/m01.jpg". */
  image: string;
  targetGeneration: TargetGeneration;
  captions: Record<Variant, string>;
}

/** `source` as analysed: the two AI rewrites collapse to one level. */
export function sourceOf(variant: Variant): "human" | "ai" {
  return variant === "human" ? "human" : "ai";
}

export const MEMES: Meme[] = [
  {
    id: "m01",
    formatName: "POV",
    image: "/memes/m01.jpg",
    targetGeneration: "genz",
    captions: {
      human: "POV: you opened the fridge for the fourth time hoping physics changed",
      ai_1: "POV: you said one more episode and the sun is coming up",
      ai_2: "POV: your 8am lecture is in nine minutes and you are still horizontal",
    },
  },
  {
    id: "m02",
    formatName: "Distracted Boyfriend",
    image: "/memes/m02.jpg",
    targetGeneration: "millennial",
    captions: {
      human: "me||the side project I will finish||the side project I started tonight",
      ai_1: "my savings||a sensible index fund||a flight booked at 2am",
      ai_2: "me||the laundry I folded||the chair I will pile it on instead",
    },
  },
  {
    id: "m03",
    formatName: "One Does Not Simply",
    image: "/memes/m03.jpg",
    targetGeneration: "genx",
    captions: {
      human: "ONE DOES NOT SIMPLY||REWIND A TAPE WITHOUT A PENCIL",
      ai_1: "ONE DOES NOT SIMPLY||LEAVE THE HOUSE WITHOUT CHECKING THE STOVE TWICE",
      ai_2: "ONE DOES NOT SIMPLY||UNDERSTAND WHAT THE PRINTER WANTS FROM YOU",
    },
  },
  {
    id: "m04",
    formatName: "Nobody: / Me:",
    image: "/memes/m04.jpg",
    targetGeneration: "genz",
    captions: {
      human: "nobody:\nnot a single soul:\nme at 3am: what if I learned to make bread",
      ai_1: "nobody:\nabsolutely nobody:\nme: rearranging my entire room instead of studying",
      ai_2: "nobody:\nme in the shower: delivering a devastating comeback from 2019",
    },
  },
  {
    id: "m05",
    formatName: "Drakeposting",
    image: "/memes/m05.jpg",
    targetGeneration: "millennial",
    captions: {
      human: "calling to book the appointment||staring at the number for six days",
      ai_1: "replying to the email today||moving it to a folder called urgent",
      ai_2: "going to bed at a reasonable hour||reading about a war I will forget",
    },
  },
  {
    id: "m06",
    formatName: "Condescending Wonka",
    image: "/memes/m06.jpg",
    targetGeneration: "genx",
    captions: {
      human: "OH, YOU FIXED IT BY TURNING IT OFF AND ON?||DO GO ON, ENGINEER",
      ai_1: "SO YOU READ THE MANUAL AFTERWARDS?||TELL ME MORE ABOUT YOUR PROCESS",
      ai_2: "YOU SAVED IT TO THE DESKTOP?||WHAT A ROBUST FILING SYSTEM",
    },
  },
  {
    id: "m07",
    formatName: "It's the ___ for me",
    image: "/memes/m07.jpg",
    targetGeneration: "genz",
    captions: {
      human: "it's the sent 11:58pm, read 11:59pm, replied never for me",
      ai_1: "it's the group chat going silent the second you suggest a date for me",
      ai_2: "it's the we should hang out soon said in a stairwell for me",
    },
  },
  {
    id: "m08",
    formatName: "This Is Fine",
    image: "/memes/m08.jpg",
    targetGeneration: "millennial",
    captions: {
      human: "my inbox||this is fine",
      ai_1: "the deadline is tomorrow and I just renamed the file||this is fine",
      ai_2: "42 browser tabs, none of them the one playing music||this is fine",
    },
  },
  {
    id: "m09",
    formatName: "Success Kid",
    image: "/memes/m09.jpg",
    targetGeneration: "genx",
    captions: {
      human: "CALLED THE DOCTOR||GOT AN APPOINTMENT THIS DECADE",
      ai_1: "WENT TO THE HARDWARE STORE FOR ONE THING||LEFT WITH ONE THING",
      ai_2: "RETURNED THE RENTAL ON TIME||REWOUND AND EVERYTHING",
    },
  },
  {
    id: "m10",
    formatName: "Gigachad",
    image: "/memes/m10.jpg",
    targetGeneration: "genz",
    captions: {
      human: "leaves the group project chat on read, submits the whole thing at 4am",
      ai_1: "reads the assignment brief before starting. yes, the entire brief.",
      ai_2: "sends a voice note. does not apologise for sending a voice note.",
    },
  },
  {
    id: "m11",
    formatName: "Expanding Brain",
    image: "/memes/m11.jpg",
    targetGeneration: "millennial",
    captions: {
      human: "writing a to-do list||writing a to-do list app||writing it in a new framework||adding the app to the to-do list",
      ai_1: "setting an alarm||setting nine alarms||negotiating with the nine alarms||moving the phone across the room",
      ai_2: "meal prepping||meal prepping once||buying the containers||the containers",
    },
  },
  {
    id: "m12",
    formatName: "All Your Base",
    image: "/memes/m12.jpg",
    targetGeneration: "genx",
    captions: {
      human: "ALL YOUR CABLE||ARE BELONG TO DRAWER",
      ai_1: "ALL YOUR PASSWORD||ARE BELONG TO STICKY NOTE",
      ai_2: "ALL YOUR WEEKEND||ARE BELONG TO IKEA",
    },
  },
  {
    id: "m13",
    formatName: "Bro really said",
    image: "/memes/m13.jpg",
    targetGeneration: "genz",
    captions: {
      human: "bro really said I'll just rest my eyes and woke up in a new tax year",
      ai_1: "bro really said I don't need the recipe and invented a new food",
      ai_2: "bro really said I work better under pressure and then created the pressure",
    },
  },
  {
    id: "m14",
    formatName: "Woman Yelling at a Cat",
    image: "/memes/m14.jpg",
    targetGeneration: "millennial",
    captions: {
      human: "YOU SAID YOU WOULD BE READY AT EIGHT||it is eight. somewhere.",
      ai_1: "WE AGREED NO PRESENTS THIS YEAR||i got you a small one. it was on sale.",
      ai_2: "YOU TOLD ME THIS RESTAURANT WAS BOOKED||they had a table. i panicked.",
    },
  },
  {
    id: "m15",
    formatName: "Grumpy Cat",
    image: "/memes/m15.jpg",
    targetGeneration: "genx",
    captions: {
      human: "THEY ASKED IF I HAD PLANS THIS WEEKEND||I DID. THEY WERE NOTHING.",
      ai_1: "THEY SAID IT WOULD BE FUN||IT WAS NOT",
      ai_2: "THEY UPDATED THE SOFTWARE||THE BUTTON IS SOMEWHERE ELSE NOW",
    },
  },
  {
    id: "m16",
    formatName: "This is so ___ coded",
    image: "/memes/m16.jpg",
    targetGeneration: "genz",
    captions: {
      human: "owning exactly one nice mug and being unreasonable about it is so sibling-coded",
      ai_1: "narrating what your pet is thinking in a specific voice is so only-child-coded",
      ai_2: "arriving 20 minutes early and sitting in the car is so eldest-daughter-coded",
    },
  },
  {
    id: "m17",
    formatName: "Two Buttons",
    image: "/memes/m17.jpg",
    targetGeneration: "millennial",
    captions: {
      human: "GO TO BED||FINISH THE THING",
      ai_1: "SAY YOU'RE BUSY||SAY YES AND DREAD IT FOR THREE WEEKS",
      ai_2: "COOK THE VEGETABLES||WATCH THEM BECOME COMPOST",
    },
  },
  {
    id: "m18",
    formatName: "Ancient Aliens",
    image: "/memes/m18.jpg",
    targetGeneration: "genx",
    captions: {
      human: "I'M NOT SAYING IT WAS THE KIDS||BUT IT WAS THE KIDS",
      ai_1: "I'M NOT SAYING THE REMOTE MOVED ITSELF||BUT THE REMOTE MOVED ITSELF",
      ai_2: "I'M NOT SAYING I NEED READING GLASSES||BUT THE MENUS GOT SMALLER",
    },
  },
  {
    id: "m19",
    formatName: "Me explaining to my mom",
    image: "/memes/m19.jpg",
    targetGeneration: "genz",
    captions: {
      human: "me explaining to my mom why I am upset about something that happened to someone I have never met",
      ai_1: "me explaining to my mom that the podcast people are not my actual friends",
      ai_2: "me explaining to my mom that I do have a job, it is just on the computer",
    },
  },
  {
    id: "m20",
    formatName: "Change My Mind",
    image: "/memes/m20.jpg",
    targetGeneration: "millennial",
    captions: {
      human: "a text that starts with hey, quick question is never quick. change my mind.",
      ai_1: "every meeting is an email that got ambitious. change my mind.",
      ai_2: "nobody has ever read the terms and conditions. change my mind.",
    },
  },
];

export const MEME_BY_ID: ReadonlyMap<string, Meme> = new Map(
  MEMES.map((m) => [m.id, m]),
);
