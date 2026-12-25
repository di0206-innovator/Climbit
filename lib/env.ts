import { z } from 'zod';

const envSchema = z.object({
  GEMINI_API_KEY: z.string().min(1, 'GEMINI_API_KEY is required'),
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().min(1, 'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is required'),
  CLERK_SECRET_KEY: z.string().min(1, 'CLERK_SECRET_KEY is required'),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url('NEXT_PUBLIC_SUPABASE_URL must be a valid URL').optional().or(z.literal('')),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional().or(z.literal('')),
});

/**
 * Validates environment variables. A Vercel production deployment with missing
 * keys fails; local and CI builds only warn, so they work without secrets.
 */
export function validateEnv() {
  for (const [a, b] of [
    ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
    ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY'],
  ]) {
    if (!process.env[a] !== !process.env[b]) {
      console.warn(`[Climbit] Only one of ${a} and ${b} is set, so the feature stays off. Set both.`);
    }
  }

  const parsed = envSchema.safeParse({
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });

  if (!parsed.success) {
    if (process.env.VERCEL_ENV === 'production') {
      const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      throw new Error(`Invalid environment configuration: ${details}`);
    }
    console.warn('\n⚠️  [Climbit Warning] ENVIRONMENT CONFIGURATION ISSUES DETECTED:');
    parsed.error.issues.forEach((issue) => {
      console.warn(`   - ${issue.path.join('.')}: ${issue.message}`);
    });
    console.warn('   Ensure these are configured in your deployment settings before launching production.\n');
  } else {
    if (process.env.NODE_ENV !== 'production') {
      console.log('✅ Environment variables validated successfully.');
    }
  }
}
