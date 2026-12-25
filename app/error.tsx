'use client';

import { useEffect } from 'react';

export default function Error({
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
      boundary: 'app/error.tsx',
      message: error.message,
      digest: error.digest,
      stack: error.stack,
    });
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-12 text-center">
      <div className="max-w-md rounded-2xl border-3 border-black bg-white p-8 shadow-[4px_4px_0_0_#000000] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
        <h2 className="text-xl font-black tracking-tight text-slate-950 dark:text-white">
          Something went wrong
        </h2>
        <p className="mt-2 text-sm font-medium text-slate-600 dark:text-slate-300">
          An unexpected error occurred. You can try again to recover this view.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-6 rounded-xl border-2 border-black bg-[#00CC66] px-5 py-2.5 text-sm font-black text-slate-950 shadow-[2px_2px_0_0_#000000] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black cursor-pointer"
        >
          Retry
        </button>
      </div>
    </div>
  );
}
