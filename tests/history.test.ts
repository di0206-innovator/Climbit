import { describe, it, expect } from 'vitest';
import { currentMonth, recordMonth, removeSampleHistory } from '../lib/history';
import type { OnboardingAnswers } from '../types';

const answers = { role: 'other' } as OnboardingAnswers;

describe('history utilities', () => {
  it('formats the current month', () => {
    expect(currentMonth(new Date(2026, 0, 31))).toBe('2026-01');
  });

  it('keeps one entry per month, oldest first', () => {
    let history = recordMonth([], '2026-03', 300, answers);
    history = recordMonth(history, '2026-01', 100, answers);
    history = recordMonth(history, '2026-03', 250, answers);
    expect(history.map((h) => [h.date, h.monthlyTotal])).toEqual([['2026-01', 100], ['2026-03', 250]]);
  });

  it('removes only generated sample months', () => {
    const [real] = recordMonth([], '2026-03', 300, answers);
    expect(removeSampleHistory([{ ...real, id: 'mock-hist-2026-02-x' }, real])).toEqual([real]);
  });
});
