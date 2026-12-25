import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextRequest, NextFetchEvent, NextResponse } from 'next/server';
import { buildCsp } from './lib/csp';

/** Continues the request with a fresh CSP nonce, which Next.js applies to its own scripts. */
function nextWithCsp(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce, process.env.NODE_ENV === 'development');
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export default function middleware(request: NextRequest, event: NextFetchEvent) {
  // Pages are public and server actions reject unauthenticated calls themselves
  // (see lib/auth.ts), so passing through without Clerk grants no access.
  if (!process.env.CLERK_SECRET_KEY) {
    return nextWithCsp(request);
  }
  return clerkMiddleware((_auth, req) => nextWithCsp(req))(request, event);
}

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for Clerk's auto-proxy path
    '/__clerk/:path*',
    '/(api|trpc)(.*)',
  ],
};
