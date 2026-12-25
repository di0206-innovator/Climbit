import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { checkRateLimit, rateLimit, RATE_LIMIT_MAX, REFILL_WINDOW_MS } from '../lib/rate-limit';

describe('Rate limiter', () => {
  let counter = 0;
  const uniqueUser = () => `rate-test-user-${++counter}`;
  const drain = (user: string) => {
    for (let i = 0; i < RATE_LIMIT_MAX; i++) expect(rateLimit(user)).toBe(true);
  };

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows exactly the burst budget, then blocks', () => {
    const user = uniqueUser();
    drain(user);
    expect(rateLimit(user)).toBe(false);
  });

  it('refills one token at a time', () => {
    const user = uniqueUser();
    drain(user);
    vi.advanceTimersByTime(REFILL_WINDOW_MS / RATE_LIMIT_MAX);
    expect(rateLimit(user)).toBe(true);
    expect(rateLimit(user)).toBe(false);
  });

  it('never refills beyond the burst budget', () => {
    const user = uniqueUser();
    drain(user);
    vi.advanceTimersByTime(REFILL_WINDOW_MS * 10);
    drain(user);
    expect(rateLimit(user)).toBe(false);
  });

  it('isolates users from each other', () => {
    const userA = uniqueUser();
    drain(userA);
    expect(rateLimit(userA)).toBe(false);
    expect(rateLimit(uniqueUser())).toBe(true);
  });

  it('does not evict a user who is still active', () => {
    const user = uniqueUser();
    drain(user);
    for (let i = 0; i < 6_000; i++) {
      rateLimit(uniqueUser());
      if (i % 1_000 === 0) rateLimit(user);
    }
    expect(rateLimit(user)).toBe(false);
  });

  it('bounds memory by evicting idle users', () => {
    const user = uniqueUser();
    drain(user);
    for (let i = 0; i < 5_000; i++) rateLimit(uniqueUser());
    expect(rateLimit(user)).toBe(true); // evicted, so it starts with a fresh bucket
  });
});

describe('Shared rate limiter', () => {
  beforeEach(() => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.test/');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'token');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it('uses the decision made in Redis', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ result: 1 })));
    expect(await checkRateLimit('shared')).toBe(true);
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ result: 0 })));
    expect(await checkRateLimit('shared')).toBe(false);
  });

  it('still enforces a limit when Redis is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('down'); }));
    for (let i = 0; i < RATE_LIMIT_MAX; i++) expect(await checkRateLimit('fallback')).toBe(true);
    expect(await checkRateLimit('fallback')).toBe(false);
  });
});
