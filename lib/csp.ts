/** Clerk serves its script from a host encoded in the publishable key (custom domains in production). */
function clerkOrigin(): string {
  const encoded = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.split('_')[2];
  if (!encoded) return '';
  try {
    const host = atob(encoded).replace(/\$$/, '');
    return /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : '';
  } catch {
    return '';
  }
}

/** Builds the Content-Security-Policy for one response. Only scripts carrying the nonce may run. */
export function buildCsp(nonce: string, isDev: boolean): string {
  const clerk = `${clerkOrigin()} https://*.clerk.accounts.dev`.trim();
  // connect-src includes Clerk's bot protection, which probes several ports
  return [
    "default-src 'self'",
    // React Refresh needs eval in development
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    "worker-src 'self' blob:",
    // Inline styles are required by Framer Motion, Recharts and Clerk
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: blob: https://img.clerk.com",
    `connect-src 'self'${isDev ? ' ws:' : ''} ${clerk} https://*.protect.clerk.com:* https://clerk-telemetry.com https://*.clerk-telemetry.com https://*.supabase.co https://vitals.vercel-analytics.com`,
    `frame-src 'self' ${clerk} https://challenges.cloudflare.com`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join('; ');
}
