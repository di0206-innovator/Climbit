// @vitest-environment node
import { afterEach, describe, it, expect, vi } from 'vitest';
import { NextRequest, type NextFetchEvent } from 'next/server';
import middleware from '../middleware';

describe('middleware', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('sends a fresh nonce with every response', async () => {
    vi.stubEnv('CLERK_SECRET_KEY', '');
    const nonce = async () => {
      const response = await middleware(new NextRequest('https://test/'), {} as NextFetchEvent);
      return response?.headers.get('content-security-policy')?.match(/'nonce-([^']+)'/)?.[1];
    };
    const first = await nonce();
    expect(first).toBeTruthy();
    expect(await nonce()).not.toBe(first);
  });
});
