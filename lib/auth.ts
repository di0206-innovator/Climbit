import { auth } from '@clerk/nextjs/server';

/**
 * Resolves the authenticated user ID from Clerk.
 *
 * Without CLERK_SECRET_KEY, local development gets a mock ID. Production fails
 * closed: callers treat the empty string as "Unauthorized".
 */
export async function getUserId(): Promise<string> {
  if (!process.env.CLERK_SECRET_KEY) {
    if (process.env.NODE_ENV === 'production') {
      console.error('CLERK_SECRET_KEY is not set; rejecting request.');
      return '';
    }
    return 'mock-user-123';
  }
  const { userId } = await auth();
  return userId || '';
}
