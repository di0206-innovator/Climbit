import { describe, it, expect, vi, beforeEach } from 'vitest';

const storage = vi.hoisted(() => {
  const data = new Map<string, string>();
  const localStorage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  };
  // The store reads window.localStorage when it is created
  Object.assign(globalThis, { localStorage, window: { localStorage } });
  return localStorage;
});

import { ANSWERS_KEY, hasUnsyncedChanges, markSynced, reconcileOwner } from '../lib/session';
import { useClimbitStore } from '../lib/store';

const createData = () => {
  storage.setItem(ANSWERS_KEY, '{"a":1}');
  useClimbitStore.setState({ selectedActions: ['x'], completedMilestones: [1] });
};

describe('reconcileOwner', () => {
  beforeEach(() => {
    storage.clear();
    useClimbitStore.getState().resetUserData();
  });

  it('lets a new sign-in claim data created while signed out', () => {
    createData();
    reconcileOwner('alice');
    expect(storage.getItem(ANSWERS_KEY)).toBe('{"a":1}');
    expect(useClimbitStore.getState().selectedActions).toEqual(['x']);
  });

  it('never shows one user the data of another', () => {
    createData();
    reconcileOwner('alice');
    reconcileOwner('bob');
    expect(storage.getItem(ANSWERS_KEY)).toBeNull();
    expect(useClimbitStore.getState().selectedActions).toEqual([]);
  });

  it('erases synced data on sign-out', () => {
    createData();
    reconcileOwner('alice');
    markSynced(true);
    reconcileOwner(null);
    expect(storage.getItem(ANSWERS_KEY)).toBeNull();
    expect(storage.getItem('climbit_parked_alice')).toBeNull();
  });

  it('restores unsynced data when its owner returns', () => {
    createData();
    reconcileOwner('alice');
    markSynced(false);
    expect(hasUnsyncedChanges()).toBe(true);
    reconcileOwner(null);
    expect(storage.getItem(ANSWERS_KEY)).toBeNull();
    reconcileOwner('alice');
    expect(storage.getItem(ANSWERS_KEY)).toBe('{"a":1}');
    expect(useClimbitStore.getState().completedMilestones).toEqual([1]);
  });

  it('keeps signed-out data while nobody signs in', () => {
    createData();
    reconcileOwner(null);
    expect(storage.getItem(ANSWERS_KEY)).toBe('{"a":1}');
  });
});
