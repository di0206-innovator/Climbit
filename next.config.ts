import type { NextConfig } from "next";
import { validateEnv } from "./lib/env";

// Ensure environment variables are healthy before compilation
validateEnv();

const nextConfig: NextConfig = {
  // Put the title in the initial HTML for everyone instead of streaming it in afterwards
  htmlLimitedBots: /.*/,
  experimental: {
    // Receipt photos are downscaled in the browser but can still exceed the 1 MB default.
    serverActions: { bodySizeLimit: '4mb' },
  },
  // Content-Security-Policy is set per request in middleware.ts
  async headers() {
    return [
      {
        // Browsers must always check for a new service worker
        source: '/sw.js',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on'
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin'
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(self), geolocation=()'
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload'
          }
        ]
      }
    ];
  }
};

export default nextConfig;
