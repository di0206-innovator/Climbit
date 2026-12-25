import { createClient } from '@supabase/supabase-js';

/**
 * Checks whether Supabase is configured with valid credentials (not placeholders).
 * 
 * @returns boolean true if Supabase URL and key are fully configured, false otherwise
 */
export function isSupabaseConfigured() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return !!(url && url !== 'https://placeholder.supabase.co' && key && key !== 'placeholder');
}

type GetToken = (options?: { template?: string }) => Promise<string | null>;

/**
 * Gets a Clerk token that Supabase accepts: from the "supabase" JWT template if
 * the project has one, otherwise the session token used by Clerk's native integration.
 */
export async function getSupabaseToken(getToken: GetToken): Promise<string> {
  const token = (await getToken({ template: 'supabase' }).catch(() => null)) ?? (await getToken());
  if (!token) throw new Error('Clerk returned no token');
  return token;
}

/** Creates a client whose requests carry the Clerk token, so Row Level Security applies. */
function createClerkSupabaseClient(clerkToken: string) {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    accessToken: async () => clerkToken,
  });
}

/**
 * Loads the user profile data from Supabase for the authenticated user.
 * Returns null if Supabase is unconfigured or the user has no row. Throws if the
 * request fails, so callers never mistake an outage for a new user.
 * 
 * @param clerkToken The authenticated Clerk session token
 * @param userId The unique user ID from Clerk
 * @returns Promise resolving to the user profile record or null
 */
export async function loadUserProfile(clerkToken: string, userId: string) {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase is not configured. Falling back to local storage.');
    return null;
  }

  const client = createClerkSupabaseClient(clerkToken);
  const { data, error } = await client
    .from('user_profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
    throw new Error(`Error loading profile from Supabase: ${error.message}`);
  }
  return data || null;
}

export type SaveResult = { status: 'saved'; updatedAt: string } | { status: 'conflict' } | { status: 'failed' };

/**
 * Saves the user's profile.
 *
 * @param expectedUpdatedAt The updated_at last seen by this device, or null if the user
 * had no row. If the row has changed since, nothing is written and the result is
 * 'conflict'. Leave undefined to overwrite.
 */
export async function saveUserProfile(
  clerkToken: string,
  userId: string,
  payload: Record<string, unknown>,
  expectedUpdatedAt?: string | null,
): Promise<SaveResult> {
  if (!isSupabaseConfigured()) return { status: 'failed' };

  const table = createClerkSupabaseClient(clerkToken).from('user_profiles');
  const row = { id: userId, ...payload, updated_at: new Date().toISOString() };
  const query =
    expectedUpdatedAt === undefined
      ? table.upsert(row, { onConflict: 'id' })
      : expectedUpdatedAt === null
        ? table.insert(row)
        : table.update(row).eq('id', userId).eq('updated_at', expectedUpdatedAt);
  const { data, error } = await query.select('updated_at');

  if (error) {
    if (error.code === '23505') return { status: 'conflict' }; // another device created the row
    console.error('Error saving profile to Supabase:', error);
    return { status: 'failed' };
  }
  return data.length > 0 ? { status: 'saved', updatedAt: data[0].updated_at } : { status: 'conflict' };
}
