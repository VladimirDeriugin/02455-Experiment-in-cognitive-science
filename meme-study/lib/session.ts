"use client";

import type { Trial } from "./assign";

/**
 * The run is mirrored to localStorage so a refresh, a locked phone or a dropped
 * connection resumes where the participant left off instead of restarting. The
 * same key also stops someone accidentally starting a second run on the same
 * device.
 */
const KEY = "meme-study.v1";

export interface StoredSession {
  participantId: string;
  trials: Trial[];
  /** Index of the next unanswered trial. */
  progress: number;
  finished: boolean;
}

export function loadSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.participantId || !Array.isArray(parsed.trials)) return null;
    return parsed;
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
