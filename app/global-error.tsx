'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: globalThis.Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // shortcut: send to Sentry or another error tracker once configured
    console.error({
      level: 'error',
      boundary: 'app/global-error.tsx',
      message: error.message,
      digest: error.digest,
      stack: error.stack,
    });
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center bg-white px-6 py-12 text-center text-slate-950">
        <div className="max-w-md rounded-2xl border-3 border-black bg-white p-8 shadow-[4px_4px_0_0_#000000]">
          <h2 className="text-xl font-black tracking-tight">Something went wrong</h2>
          <p className="mt-2 text-sm font-medium text-slate-600">
            A critical error occurred while loading the application.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="mt-6 rounded-xl border-2 border-black bg-[#00CC66] px-5 py-2.5 text-sm font-black text-slate-950 shadow-[2px_2px_0_0_#000000] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black cursor-pointer"
          >
            Retry
          </button>
        </div>
      </body>
    </html>
  );
}
