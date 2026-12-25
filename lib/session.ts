import { useClimbitStore } from './store';

export const ANSWERS_KEY = 'climbit_answers';
const OWNER_KEY = 'climbit_owner';
const SYNCED_KEY = 'climbit_synced';
const CHANGED_AT_KEY = 'climbit_changed_at';
const parkedKey = (userId: string) => `climbit_parked_${userId}`;

/** Records whether the signed-in user's data on this device is also in their account. */
export function markSynced(synced: boolean) {
  if (!localStorage.getItem(OWNER_KEY)) return;
  localStorage.setItem(SYNCED_KEY, synced ? '1' : '0');
  if (synced) localStorage.removeItem(CHANGED_AT_KEY);
  else localStorage.setItem(CHANGED_AT_KEY, new Date().toISOString());
}

/** Whether this device has changes that never reached the account and are newer than its copy. */
export function hasNewerLocalChanges(cloudUpdatedAt: string | undefined): boolean {
  if (localStorage.getItem(SYNCED_KEY) !== '0' || !localStorage.getItem(ANSWERS_KEY)) return false;
  const changedAt = Date.parse(localStorage.getItem(CHANGED_AT_KEY) ?? '');
  return !cloudUpdatedAt || Number.isNaN(changedAt) || changedAt > Date.parse(cloudUpdatedAt);
}

/** Answers given while signed out, before this user signed in. */
export function getGuestAnswers(): string | null {
  return localStorage.getItem(SYNCED_KEY) === null ? localStorage.getItem(ANSWERS_KEY) : null;
}

/**
 * Keeps one user's data from showing up for the next person on a shared device.
 *
 * Data created while signed out is claimed by whoever signs in. When the owner
 * signs out or changes, their data is removed. If it never reached the cloud it
 * is parked under their user ID and restored when they return, so it isn't lost.
 *
 * Idempotent. Call it only once Clerk has loaded.
 */
export function reconcileOwner(userId: string | null | undefined) {
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner === (userId || null)) return;

  if (owner) {
    const answers = localStorage.getItem(ANSWERS_KEY);
    if (answers && localStorage.getItem(SYNCED_KEY) !== '1') {
      const { selectedActions, completedMilestones, history, activityLog } = useClimbitStore.getState();
      localStorage.setItem(
        parkedKey(owner),
        JSON.stringify({ answers, changedAt: localStorage.getItem(CHANGED_AT_KEY), state: { selectedActions, completedMilestones, history, activityLog } }),
      );
    }
    localStorage.removeItem(ANSWERS_KEY);
    localStorage.removeItem(OWNER_KEY);
    localStorage.removeItem(SYNCED_KEY);
    localStorage.removeItem(CHANGED_AT_KEY);
    useClimbitStore.getState().resetUserData();
  }

  if (userId) {
    localStorage.setItem(OWNER_KEY, userId);
    const parked = localStorage.getItem(parkedKey(userId));
    // Leave parked data alone if new answers were just given while signed out
    if (parked && !localStorage.getItem(ANSWERS_KEY)) {
      try {
        const { answers, changedAt, state } = JSON.parse(parked);
        localStorage.setItem(ANSWERS_KEY, answers);
        localStorage.setItem(SYNCED_KEY, '0');
        if (changedAt) localStorage.setItem(CHANGED_AT_KEY, changedAt);
        useClimbitStore.setState(state);
        localStorage.removeItem(parkedKey(userId));
      } catch (err) {
        console.error('Could not restore saved local data:', err);
      }
    }
  }
}
