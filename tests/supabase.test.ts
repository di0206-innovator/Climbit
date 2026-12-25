import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { upsert, insert, update, eq, single, select } = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
  const select = vi.fn();
  const eq = vi.fn((): unknown => ({ eq, select }));
  return { select, eq, single: vi.fn(), upsert: vi.fn(() => ({ select })), insert: vi.fn(() => ({ select })), update: vi.fn(() => ({ eq })) };
});
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: () => ({ upsert, insert, update, select: () => ({ eq: () => ({ single }) }) }),
  }),
}));

import { parseProfileLists } from '../lib/validation/schemas';
import { getSupabaseToken, loadUserProfile, saveUserProfile } from '../lib/supabase';

describe('profile storage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('only writes columns that exist in the schema', async () => {
    select.mockResolvedValue({ data: [{ updated_at: 'v2' }], error: null });
    const dashboard = readFileSync('app/dashboard/page.tsx', 'utf8');
    const synced = dashboard.slice(dashboard.indexOf('function getSyncPayload'), dashboard.indexOf('export default'));
    const payload = Object.fromEntries(Array.from(synced.matchAll(/^ {4}(\w+): s\./gm), (m) => [m[1], null]));
    expect(Object.keys(payload).length).toBeGreaterThan(5);

    expect(await saveUserProfile('token', 'user', payload)).toEqual({ status: 'saved', updatedAt: 'v2' });
    const schema = readFileSync('supabase_schema.sql', 'utf8');
    const table = schema.slice(schema.indexOf('create table'), schema.indexOf(');', schema.indexOf('create table')));
    for (const column of Object.keys((upsert.mock.calls as unknown[][])[0][0] as object)) {
      expect(table).toMatch(new RegExp(`^  ${column} `, 'm'));
    }
  });

  it('reports a rejected write', async () => {
    select.mockResolvedValue({ data: null, error: { message: 'nope' } });
    expect(await saveUserProfile('token', 'user', {})).toEqual({ status: 'failed' });
  });

  it('refuses to overwrite a profile changed on another device', async () => {
    select.mockResolvedValue({ data: [], error: null });
    expect(await saveUserProfile('token', 'user', {}, 'v1')).toEqual({ status: 'conflict' });
    expect(eq).toHaveBeenCalledWith('updated_at', 'v1');

    select.mockResolvedValue({ data: null, error: { code: '23505', message: 'duplicate' } });
    expect(await saveUserProfile('token', 'user', {}, null)).toEqual({ status: 'conflict' });
    expect(insert).toHaveBeenCalledOnce();
  });

  it('works with or without a Clerk JWT template', async () => {
    expect(await getSupabaseToken(async (o) => (o?.template ? 'template' : 'session'))).toBe('template');
    const noTemplate = async (o?: { template?: string }) => {
      if (o?.template) throw new Error('not found');
      return 'session';
    };
    expect(await getSupabaseToken(noTemplate)).toBe('session');
    await expect(getSupabaseToken(async () => null)).rejects.toThrow('no token');
  });

  it('drops malformed entries from a loaded profile', () => {
    const activity = { id: 'a', date: '2026-01-02', category: 'Diet', description: 'Lunch', kg: 2 };
    expect(
      parseProfileLists({ activity_log_json: [activity, { id: 'b' }, null], completed_milestones: [1, 9], history_json: 'x' }),
    ).toEqual({ activityLog: [activity], completedMilestones: [1], history: [], selectedActions: [] });
  });

  it('distinguishes a new user from a failed load', async () => {
    single.mockResolvedValueOnce({ data: null, error: { code: 'PGRST116', message: 'no rows' } });
    expect(await loadUserProfile('token', 'user')).toBeNull();
    single.mockResolvedValueOnce({ data: null, error: { code: '500', message: 'down' } });
    await expect(loadUserProfile('token', 'user')).rejects.toThrow('down');
  });
});
