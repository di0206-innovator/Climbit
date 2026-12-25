import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { upsert, single } = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
  return { upsert: vi.fn(), single: vi.fn() };
});
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ from: () => ({ upsert, select: () => ({ eq: () => ({ single }) }) }) }),
}));

import { loadUserProfile, saveUserProfile } from '../lib/supabase';

describe('profile storage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('only writes columns that exist in the schema', async () => {
    upsert.mockResolvedValue({ error: null });
    const dashboard = readFileSync('app/dashboard/page.tsx', 'utf8');
    const synced = dashboard.slice(dashboard.indexOf('function getSyncPayload'), dashboard.indexOf('export default'));
    const payload = Object.fromEntries(Array.from(synced.matchAll(/^ {4}(\w+): s\./gm), (m) => [m[1], null]));
    expect(Object.keys(payload).length).toBeGreaterThan(5);

    expect(await saveUserProfile('token', 'user', payload)).toBe(true);
    const schema = readFileSync('supabase_schema.sql', 'utf8');
    const table = schema.slice(schema.indexOf('create table'), schema.indexOf(');', schema.indexOf('create table')));
    for (const column of Object.keys(upsert.mock.calls[0][0])) {
      expect(table).toMatch(new RegExp(`^  ${column} `, 'm'));
    }
  });

  it('reports a rejected write', async () => {
    upsert.mockResolvedValue({ error: { message: 'nope' } });
    expect(await saveUserProfile('token', 'user', {})).toBe(false);
  });

  it('distinguishes a new user from a failed load', async () => {
    single.mockResolvedValueOnce({ data: null, error: { code: 'PGRST116', message: 'no rows' } });
    expect(await loadUserProfile('token', 'user')).toBeNull();
    single.mockResolvedValueOnce({ data: null, error: { code: '500', message: 'down' } });
    await expect(loadUserProfile('token', 'user')).rejects.toThrow('down');
  });
});
