import { afterEach, describe, it, expect, vi } from 'vitest';
import { buildCsp } from '../lib/csp';

describe('buildCsp', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('allows only nonced scripts in production', () => {
    const scripts = buildCsp('abc', false).split('; ').find((d) => d.startsWith('script-src'));
    expect(scripts).toBe("script-src 'self' 'nonce-abc' 'strict-dynamic'");
  });

  it('allows the Clerk domain encoded in the publishable key', () => {
    vi.stubEnv('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', `pk_live_${btoa('clerk.example.com$')}`);
    expect(buildCsp('abc', false)).toMatch(/connect-src [^;]*https:\/\/clerk\.example\.com/);
  });

  it('ignores a malformed key', () => {
    vi.stubEnv('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', `pk_live_${btoa("x; script-src *")}`);
    expect(buildCsp('abc', false)).not.toContain('script-src *');
  });
});
