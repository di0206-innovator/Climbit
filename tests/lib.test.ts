import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { calculateFootprint, getCarbonGrade, simulateHabits } from '../lib/carbon';
import { buildProjection } from '../lib/projection';
import { wrapText } from '../lib/share';
import { validateEnv } from '../lib/env';
import { ACTIONS_CATALOG } from '../data/actions';
import type { OnboardingAnswers } from '../types';

const answers: OnboardingAnswers = {
  role: 'student',
  livingStyle: 'hostel',
  commuteMode: 'public_transit',
  dietPattern: 'vegan',
  deliveryFrequency: 'rarely',
  travelFrequency: 'rarely',
  acUsageProxy: 'none',
  electricityUsageProxy: 'low',
};

describe('simulateHabits', () => {
  const footprint = calculateFootprint(answers);

  it('counts a repeated action once', () => {
    const once = simulateHabits(footprint, ['swap_one_meal_per_day']);
    expect(simulateHabits(footprint, ['swap_one_meal_per_day', 'swap_one_meal_per_day'])).toEqual(once);
  });

  it('caps combined savings at what the category emits', () => {
    const electricity = ACTIONS_CATALOG.filter((a) => a.category === 'electricity').map((a) => a.id);
    expect(electricity.length).toBeGreaterThan(1);
    expect(simulateHabits(footprint, electricity).monthlyReduction).toBe(60);
  });

  it('never goes below zero with every action selected', () => {
    const result = simulateHabits(footprint, ACTIONS_CATALOG.map((a) => a.id));
    expect(result.newFootprint).toBeGreaterThanOrEqual(0);
    expect(result.newFootprint + result.monthlyReduction).toBe(footprint.monthlyTotal);
  });
});

describe('commute switch', () => {
  it('leaves the emissions of the transit it switches to', () => {
    const driver = calculateFootprint({ ...answers, commuteMode: 'personal_vehicle' });
    const transit = calculateFootprint(answers);
    expect(simulateHabits(driver, ['take_metro_instead_of_cab']).newFootprint).toBe(transit.monthlyTotal);
  });

  it('counts no money for actions that save no carbon', () => {
    const walker = calculateFootprint({ ...answers, commuteMode: 'walk_cycle' });
    expect(simulateHabits(walker, ['take_metro_instead_of_cab'])).toMatchObject({ monthlyReduction: 0, moneySaved: 0 });
  });
});

describe('getCarbonGrade', () => {
  it.each([[132, 'A+'], [150, 'A+'], [200, 'A'], [350, 'B'], [351, 'C'], [500, 'C'], [750, 'D'], [751, 'F']])('%i kg is %s', (kg, grade) => {
    expect(getCarbonGrade(kg).carbonGrade).toBe(grade);
  });
});

describe('buildProjection', () => {
  it('reflects the selected actions instead of assuming a reduction', () => {
    const unchanged = buildProjection(100, 100, 2030);
    expect(unchanged.every((p) => p.withActions === 1200 && p.current === 1200)).toBe(true);

    const reduced = buildProjection(100, 60, 2030);
    expect(reduced.map((p) => p.withActions)).toEqual([1200, 720, 720, 720, 720, 720]);
    expect(reduced[5]).toMatchObject({ year: 2035, netZero: 0 });
  });
});

describe('wrapText', () => {
  const measure = (s: string) => s.length;
  it('wraps on words', () => expect(wrapText('one two three', 7, 2, measure)).toEqual(['one two', 'three']));
  it('ends with an ellipsis when it runs out of lines', () => {
    const lines = wrapText('one two three four five', 7, 2, measure);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith('…')).toBe(true);
  });
  it('clips a word that is too long', () => expect(wrapText('abcdefghij', 5, 1, measure)).toEqual(['abcd…']));
});

describe('validateEnv', () => {
  beforeEach(() => {
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });
  afterEach(() => vi.unstubAllEnvs());

  it('fails a production deployment with missing keys', () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(() => validateEnv()).toThrow('GEMINI_API_KEY');
  });

  it('only warns elsewhere', () => {
    vi.stubEnv('VERCEL_ENV', '');
    expect(() => validateEnv()).not.toThrow();
    expect(console.warn).toHaveBeenCalled();
  });
});
