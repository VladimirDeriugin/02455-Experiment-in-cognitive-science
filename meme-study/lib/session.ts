"use client";

import type { ClientTrial } from "./assign";

/**
 * The run is mirrored to localStorage so a refresh, a locked phone or a dropped
 * connection resumes where the participant left off instead of restarting. The
 * same key also stops someone accidentally starting a second run on the same
 * device, which would create a second participant row.
 *
 * Ratings are mirrored too, because the participant can step back through the
 * block and change an answer, and the UI has to show what they picked.
 */
const KEY = "meme-study.v2";

export interface StoredSession {
  participantId: string;
  trials: ClientTrial[];
  /** Rating per trial index; null = not yet answered. */
  ratings: (number | null)[];
  /** What the server has already been told, so a revisit does not re-post. */
  saved: (number | null)[];
  /** Index of the trial currently on screen. */
  position: number;
  finished: boolean;
}

export function newSession(
  participantId: string,
  trials: ClientTrial[],
): StoredSession {
  return {
    participantId,
    trials,
    ratings: trials.map(() => null),
    saved: trials.map(() => null),
    position: 0,
    finished: false,
  };
}

export function loadSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as StoredSession;
    // A session written by an older build can have a different shape; treating
    // it as absent is better than crashing the page for that participant.
    if (
      !s?.participantId ||
      !Array.isArray(s.trials) ||
      !Array.isArray(s.ratings) ||
      s.ratings.length !== s.trials.length
    ) {
      return null;
    }
    if (!Array.isArray(s.saved) || s.saved.length !== s.trials.length) {
      s.saved = s.trials.map(() => null);
    }
    return s;
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // Private browsing or blocked storage: the run still works, it just cannot
    // be resumed. Never let this take down the study.
  }
}

export function clearSession(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* see above */
  }
}
