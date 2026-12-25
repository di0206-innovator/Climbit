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
  // Still full of active users: evict the least recently active so memory stays bounded.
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
  // Re-inserting keeps the map ordered by last use, so eviction drops idle users first
  if (bucket) {
    limits.delete(identifier);
    limits.set(identifier, bucket);
  }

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

/** The same token bucket as rateLimit(), run atomically in Redis. */
const TOKEN_BUCKET_SCRIPT = `
local max, window = tonumber(ARGV[1]), tonumber(ARGV[2])
local time = redis.call('TIME')
local now = time[1] * 1000 + math.floor(time[2] / 1000)
local bucket = redis.call('HMGET', KEYS[1], 'tokens', 'at')
local tokens = tonumber(bucket[1]) or max
local at = tonumber(bucket[2]) or now
tokens = math.min(max, tokens + (now - at) / window * max)
local allowed = tokens >= 1 and 1 or 0
redis.call('HSET', KEYS[1], 'tokens', tostring(tokens - allowed), 'at', now)
redis.call('PEXPIRE', KEYS[1], window)
return allowed`;

/** Throws if Redis can't be reached. */
async function redisRateLimit(url: string, token: string, identifier: string): Promise<boolean> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(['EVAL', TOKEN_BUCKET_SCRIPT, 1, `climbit:rate:${identifier}`, RATE_LIMIT_MAX, REFILL_WINDOW_MS]),
    cache: 'no-store',
    signal: AbortSignal.timeout(2_000),
  });
  if (!response.ok) throw new Error(`Redis responded with ${response.status}`);
  const { result } = await response.json();
  if (result !== 0 && result !== 1) throw new Error('Unexpected Redis response');
  return result === 1;
}

/** Returns true if the user may make another request. If Redis fails, the in-memory limit still applies. */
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
