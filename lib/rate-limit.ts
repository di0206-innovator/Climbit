/**
 * Per-user rate limiter for server actions.
 *
 * With UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN set, the count is
 * shared by all server instances. Otherwise it is kept in this process's memory,
 * which resets on cold start and is not shared.
 */

type TokenBucket = {
  tokens: number;
  lastRefill: number;
};

const limits = new Map<string, TokenBucket>();

/** Maximum burst per user. A dashboard load uses three requests. */
export const RATE_LIMIT_MAX = 30;
/** Time for an empty bucket to refill completely. */
export const REFILL_WINDOW_MS = 60_000;
/** Bucket count that triggers cleanup of idle users. */
const MAX_BUCKETS = 5_000;

function pruneBuckets(now: number) {
  // A bucket idle for a whole window is full again, so dropping it loses nothing.
  limits.forEach((bucket, key) => {
    if (now - bucket.lastRefill >= REFILL_WINDOW_MS) limits.delete(key);
  });
  // Still full of active users: evict the oldest so memory stays bounded.
  while (limits.size >= MAX_BUCKETS) {
    limits.delete(limits.keys().next().value as string);
  }
}

/**
 * In-memory token bucket. Consumes one token for the user.
 *
 * @param identifier Unique identifier for the user (e.g. userId)
 * @returns true if the request is allowed, false if rate limited
 */
export function rateLimit(identifier: string): boolean {
  const now = Date.now();
  let bucket = limits.get(identifier);

  if (!bucket) {
    if (limits.size >= MAX_BUCKETS) pruneBuckets(now);
    bucket = { tokens: RATE_LIMIT_MAX, lastRefill: now };
    limits.set(identifier, bucket);
  }

  const refill = ((now - bucket.lastRefill) / REFILL_WINDOW_MS) * RATE_LIMIT_MAX;
  bucket.tokens = Math.min(RATE_LIMIT_MAX, bucket.tokens + refill);
  bucket.lastRefill = now;

  if (bucket.tokens < 1) return false;
  bucket.tokens -= 1;
  return true;
}

/** Counts requests in a fixed window in Redis. Throws if Redis can't be reached. */
async function redisRateLimit(url: string, token: string, identifier: string): Promise<boolean> {
  const window = Math.floor(Date.now() / REFILL_WINDOW_MS);
  const key = `climbit:rate:${identifier}:${window}`;
  const response = await fetch(`${url.replace(/\/$/, '')}/multi-exec`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify([['INCR', key], ['PEXPIRE', key, REFILL_WINDOW_MS]]),
    cache: 'no-store',
    signal: AbortSignal.timeout(2_000),
  });
  if (!response.ok) throw new Error(`Redis responded with ${response.status}`);
  const count = (await response.json())?.[0]?.result;
  if (typeof count !== 'number') throw new Error('Unexpected Redis response');
  return count <= RATE_LIMIT_MAX;
}

/** Returns true if the user may make another request. Falls back to memory if Redis fails. */
export async function checkRateLimit(identifier: string): Promise<boolean> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    try {
      return await redisRateLimit(url, token, identifier);
    } catch (err) {
      console.error('Shared rate limit unavailable, using the in-memory limit:', err);
    }
  }
  return rateLimit(identifier);
}
