import type { TestResult } from "./types";

const KEY = "speedtest:history";
const EVENT = "speedtest:history-change";
export const HISTORY_LIMIT = 20;

/** Raw localStorage value; a string, so useSyncExternalStore gets a stable snapshot. */
export function getHistorySnapshot(): string {
  try {
    return localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

export function getServerHistorySnapshot(): string {
  return "[]";
}

export function subscribeHistory(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function parseHistory(raw: string): TestResult[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? (value as TestResult[]) : [];
  } catch {
    return [];
  }
}

function write(results: TestResult[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(results));
  } catch {
    // Storage full or unavailable: history is best-effort.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Newest first, capped at HISTORY_LIMIT. */
export function addResult(result: TestResult) {
  write([result, ...parseHistory(getHistorySnapshot())].slice(0, HISTORY_LIMIT));
}

export function clearHistory() {
  write([]);
}
