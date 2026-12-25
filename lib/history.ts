import { OnboardingAnswers, FootprintHistoryEntry } from '../types';

/** The current month as "YYYY-MM". */
export function currentMonth(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/** Adds an entry for the month, replacing any existing one, sorted oldest first. */
export function recordMonth(
  history: FootprintHistoryEntry[],
  date: string,
  monthlyTotal: number,
  answers: OnboardingAnswers,
): FootprintHistoryEntry[] {
  const entry = { id: `hist-${date}-${crypto.randomUUID()}`, date, monthlyTotal, answers };
  return [...history.filter((h) => h.date !== date), entry].sort((a, b) => a.date.localeCompare(b.date));
}

/** Drops the made-up months that earlier versions generated for new users. */
export function removeSampleHistory(history: FootprintHistoryEntry[]): FootprintHistoryEntry[] {
  return history.filter((h) => !h.id.startsWith('mock-hist-'));
}
