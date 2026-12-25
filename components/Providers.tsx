'use client';

import React, { useEffect } from 'react';
import { useAuth } from '@clerk/nextjs';
import { MotionConfig } from 'framer-motion';
import { reconcileOwner } from '../lib/session';
import { ToastProvider } from './ui/toast';

export default function Providers({ children }: { children: React.ReactNode }) {
  const { isLoaded, userId } = useAuth();

  useEffect(() => {
    if (isLoaded) reconcileOwner(userId);
  }, [isLoaded, userId]);

  useEffect(() => {
    // Development builds change constantly, so caching them only causes confusion
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch((err) => console.error('Service worker registration failed:', err));
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>{children}</ToastProvider>
    </MotionConfig>
  );
}
