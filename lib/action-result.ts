import { getUserId } from './auth';
import { checkRateLimit } from './rate-limit';

export type ActionError = 'unauthorized' | 'rate_limited' | 'busy' | 'unreadable' | 'failed';

/** Returned instead of thrown, because production builds strip error messages from server actions. */
export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: ActionError };

/** Checks that the caller is signed in and within the rate limit. Returns null if so. */
export async function checkCaller(): Promise<ActionError | null> {
  const userId = await getUserId();
  if (!userId) return 'unauthorized';
  return (await checkRateLimit(userId)) ? null : 'rate_limited';
}
