'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { useAuth } from '@clerk/nextjs';
import { TrendingDown, Calendar, Plus, Trash2, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { motion } from 'framer-motion';

import { useClimbitStore } from '../../lib/store';
import { OnboardingAnswers } from '../../types';
import { calculateFootprint, rankActions, generateChallenge, simulateHabits } from '../../lib/carbon';
import { onboardingSchema, parseProfileLists } from '../../lib/validation/schemas';
import { 
  getProfileSummaryAction, 
  getRecommendationExplanationAction
} from '../actions/ai';
import { getSupabaseToken, isSupabaseConfigured, loadUserProfile, saveUserProfile } from '../../lib/supabase';
import { ANSWERS_KEY, getGuestAnswers, hasNewerLocalChanges, markSynced, reconcileOwner } from '../../lib/session';
import { currentMonth, recordMonth, removeSampleHistory } from '../../lib/history';

// Modular Components
import CarbonOverview from '../../components/dashboard/CarbonOverview';
import ActionRecommendations from '../../components/dashboard/ActionRecommendations';
import AILoggerPanel from '../../components/dashboard/AILoggerPanel';
import ChallengeTracker from '../../components/dashboard/ChallengeTracker';
import Button from '../../components/ui/button';
import LogFootprintModal from '../../components/dashboard/LogFootprintModal';

const PredictiveChart = dynamic(() => import('../../components/PredictiveChart'), {
  ssr: false,
  loading: () => <div className="h-[300px] w-full flex items-center justify-center text-slate-700 text-sm font-bold">Loading predictive chart...</div>
});

const HistoryChart = dynamic(() => import('../../components/HistoryChart'), {
  ssr: false,
  loading: () => <div className="h-[300px] w-full flex items-center justify-center text-slate-700 text-sm font-bold">Loading history chart...</div>
});

/** The part of the store that is saved to the user's account. */
function getSyncPayload() {
  const s = useClimbitStore.getState();
  return {
    answers_json: s.answers,
    footprint_json: s.footprint,
    challenge_json: s.challenge,
    ranked_actions_json: s.rankedActions,
    selected_actions: s.selectedActions,
    completed_milestones: s.completedMilestones,
    history_json: s.history,
    activity_log_json: s.activityLog,
  };
}

export default function Dashboard() {
  const router = useRouter();
  const store = useClimbitStore();
  const { isLoaded, userId, getToken } = useAuth();
  const [isInitializing, setIsInitializing] = useState(true);
  const [activeTab, setActiveTab] = useState<'projection' | 'history'>('projection');
  const [isLogOpen, setIsLogOpen] = useState(false);
  // 'ready' means the cloud profile was read successfully, so it is safe to write.
  const [cloudStatus, setCloudStatus] = useState<'off' | 'ready' | 'error' | 'conflict'>('off');
  const [loadFailed, setLoadFailed] = useState(false);
  // Answers given while signed out by someone whose account already has a profile
  const [guestAnswers, setGuestAnswers] = useState<OnboardingAnswers | null>(null);
  const lastSavedRef = useRef<string | null>(null);
  const cloudVersionRef = useRef<string | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  // Load answers from Supabase or fallback to localStorage
  useEffect(() => {
    let active = true;
    let redirectTimeout: ReturnType<typeof setTimeout> | undefined;

    // Timeout fallback if Clerk takes too long to load (prevents loader freeze)
    const fallbackTimeout = setTimeout(() => {
      if (active && !isLoaded) {
        console.warn("Clerk load timed out. Falling back to local mode.");
        runInitData(false);
      }
    }, 2000);

    const runInitData = async (clerkLoaded: boolean) => {
      let rawAnswers: string | null = null;
      let usedSupabase = false;
      let cloudFailed = false;
      lastSavedRef.current = null;
      cloudVersionRef.current = null;

      if (clerkLoaded) reconcileOwner(userId);

      if (clerkLoaded && userId && isSupabaseConfigured()) {
        try {
          const profile = await loadUserProfile(await getSupabaseToken(getToken), userId);
          if (!active) return;
          cloudVersionRef.current = profile?.updated_at ?? null;
          if (profile?.answers_json && !hasNewerLocalChanges(profile.updated_at)) {
            const guest = onboardingSchema.safeParse(JSON.parse(getGuestAnswers() ?? 'null'));
            const cloud = onboardingSchema.safeParse(profile.answers_json);
            if (guest.success && cloud.success && JSON.stringify(guest.data) !== JSON.stringify(cloud.data)) {
              setGuestAnswers(guest.data);
            }
            rawAnswers = JSON.stringify(profile.answers_json);
            usedSupabase = true;
            useClimbitStore.setState(parseProfileLists(profile));
          }
        } catch (err) {
          console.error('Could not load profile from Supabase:', err);
          cloudFailed = true;
        }
      }
      if (!active) return;

      // Fallback to local storage
      if (!rawAnswers) {
        rawAnswers = localStorage.getItem(ANSWERS_KEY);
      }

      // Don't send a returning user to onboarding just because the request failed
      if (!rawAnswers && cloudFailed) {
        setLoadFailed(true);
        return;
      }

      // Clerk may still be loading, and a signed-in user's answers may be in the cloud
      if (!rawAnswers && !clerkLoaded) {
        redirectTimeout = setTimeout(() => active && router.push('/onboarding'), 6000);
        return;
      }

      if (!rawAnswers) {
        router.push('/onboarding');
        return;
      }

      try {
        const parsedAnswers = JSON.parse(rawAnswers);
        const validation = onboardingSchema.safeParse(parsedAnswers);
        if (!validation.success) {
          router.push('/onboarding');
          return;
        }

        const validatedAnswers = validation.data as OnboardingAnswers;
        const calculatedFootprint = calculateFootprint(validatedAnswers);
        const ranked = rankActions(validatedAnswers, calculatedFootprint);
        const generatedChallenge = generateChallenge(validatedAnswers, ranked);

        store.setCoreData(validatedAnswers, calculatedFootprint, ranked, generatedChallenge);

        const savedHistory = removeSampleHistory(useClimbitStore.getState().history);
        store.setHistory(
          savedHistory.length > 0
            ? savedHistory
            : recordMonth([], currentMonth(), calculatedFootprint.monthlyTotal, validatedAnswers),
        );

        // Forget selections that no longer apply to the current answers
        store.setSelectedActions(
          useClimbitStore.getState().selectedActions.filter((id) => ranked.some((action) => action.id === id)),
        );
        if (ranked.length > 0 && !usedSupabase && useClimbitStore.getState().selectedActions.length === 0) {
          store.setSelectedActions([ranked[0].id]);
        }

        if (clerkLoaded && userId && isSupabaseConfigured()) {
          if (usedSupabase) {
            localStorage.setItem(ANSWERS_KEY, rawAnswers);
            lastSavedRef.current = JSON.stringify(getSyncPayload());
            markSynced(true);
          }
          setCloudStatus(cloudFailed ? 'error' : 'ready');
        } else {
          setCloudStatus('off');
        }

        // Trigger AI requests safely if authenticated to avoid Clerk 500 errors
        if (clerkLoaded && userId) {
          getProfileSummaryAction(validatedAnswers)
            .then(store.setProfileSummary)
            .catch(err => console.error('Profile summary AI load failed:', err));
            
          if (ranked.length > 0) {
            getRecommendationExplanationAction(validatedAnswers, ranked[0].id)
              .then(store.setRecExplanation)
              .catch(err => console.error('Recommendation explanation AI load failed:', err));
          }
        }
        
        setIsInitializing(false);
      } catch (e) {
        console.error('Failed to parse onboarding answers', e);
        router.push('/onboarding');
      }
    };

    if (isLoaded) {
      clearTimeout(fallbackTimeout);
      runInitData(true);
    }

    return () => {
      active = false;
      clearTimeout(fallbackTimeout);
      clearTimeout(redirectTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, isLoaded, userId]);

  // Recalculate simulation results whenever checked actions change
  useEffect(() => {
    if (store.footprint) {
      const sim = simulateHabits(store.footprint, store.selectedActions);
      store.setSimulation(sim);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.selectedActions, store.footprint]);

  const saveToCloud = useCallback(() => {
    // One save at a time, so each knows the version the previous one wrote
    saveQueueRef.current = saveQueueRef.current.then(async () => {
      const payload = getSyncPayload();
      const serialized = JSON.stringify(payload);
      // answers are cleared on sign-out; never save that over the account
      if (!userId || !payload.answers_json || serialized === lastSavedRef.current) return;
      try {
        const token = await getSupabaseToken(getToken);
        const result = await saveUserProfile(token, userId, payload, cloudVersionRef.current);
        if (result.status === 'saved') {
          cloudVersionRef.current = result.updatedAt;
          lastSavedRef.current = serialized;
          if (JSON.stringify(getSyncPayload()) === serialized) markSynced(true);
        }
        setCloudStatus(result.status === 'saved' ? 'ready' : result.status === 'conflict' ? 'conflict' : 'error');
      } catch (err) {
        console.error('Could not save profile to Supabase:', err);
        setCloudStatus('error');
      }
    });
  }, [userId, getToken]);

  // Save changes to the account shortly after they happen
  const { answers, selectedActions, completedMilestones, history, activityLog } = store;
  useEffect(() => {
    if (isInitializing || cloudStatus !== 'ready' || !answers) return;
    if (JSON.stringify(getSyncPayload()) === lastSavedRef.current) return;
    markSynced(false);
    const timer = setTimeout(saveToCloud, 800);
    return () => clearTimeout(timer);
  }, [isInitializing, cloudStatus, saveToCloud, answers, selectedActions, completedMilestones, history, activityLog]);

  // Don't wait for the timer when the user leaves
  useEffect(() => {
    if (cloudStatus !== 'ready') return;
    const flush = () => {
      if (document.visibilityState === 'hidden') saveToCloud();
    };
    document.addEventListener('visibilitychange', flush);
    return () => {
      document.removeEventListener('visibilitychange', flush);
    };
  }, [cloudStatus, saveToCloud]);

  const applyGuestAnswers = (next: OnboardingAnswers) => {
    const nextFootprint = calculateFootprint(next);
    const ranked = rankActions(next, nextFootprint);
    localStorage.setItem(ANSWERS_KEY, JSON.stringify(next));
    store.setCoreData(next, nextFootprint, ranked, generateChallenge(next, ranked));
    useClimbitStore.setState({
      selectedActions: ranked.slice(0, 1).map((action) => action.id),
      completedMilestones: [],
      history: recordMonth(store.history, currentMonth(), nextFootprint.monthlyTotal, next),
      profileSummary: null,
      recExplanation: null,
      objection: null,
      weeklyReflection: null,
    });
    setGuestAnswers(null);
  };

  const handleDeleteHistory = (id: string) => {
    store.setHistory(store.history.filter((h) => h.id !== id));
  };

  if (loadFailed) {
    return (
      <div className="min-h-screen neo-grid flex items-center justify-center text-slate-900 px-4">
        <div role="alert" className="flex flex-col items-center gap-4 text-center max-w-sm">
          <p className="font-extrabold text-sm">We couldn&apos;t load your profile. Check your connection and try again.</p>
          <Button onClick={() => window.location.reload()} size="sm">Try again</Button>
        </div>
      </div>
    );
  }

  if (isInitializing || !store.answers || !store.footprint || !store.challenge || !store.simulation) {
    return (
      <div className="min-h-screen neo-grid flex items-center justify-center text-slate-900">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 border-4 border-black border-t-[#00CC66] rounded-full animate-spin" />
          <span className="font-extrabold text-sm">Building dashboard...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen neo-grid text-slate-950 selection:bg-emerald-500/30 pb-20">
      {(cloudStatus === 'error' || cloudStatus === 'conflict') && (
        <div role="alert" className="max-w-6xl mx-auto px-4 mt-6">
          <div className="p-3 bg-[#FFEEDD] border-2 border-black rounded-xl text-xs font-bold flex items-center justify-between gap-3">
            <span>
              {cloudStatus === 'conflict'
                ? 'Your profile was changed on another device. Reload to continue with the latest version.'
                : "We couldn't sync with your account. Your changes are saved on this device only."}
            </span>
            <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
              {cloudStatus === 'conflict' ? 'Reload' : 'Retry'}
            </Button>
          </div>
        </div>
      )}
      {guestAnswers && (
        <div role="status" className="max-w-6xl mx-auto px-4 mt-6">
          <div className="p-3 bg-white border-2 border-black rounded-xl text-xs font-bold flex flex-wrap items-center justify-between gap-3">
            <span>You answered the questions before logging in. This is your saved profile. Replace it with your new answers?</span>
            <span className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setGuestAnswers(null)}>Keep saved</Button>
              <Button size="sm" onClick={() => applyGuestAnswers(guestAnswers)}>Use new answers</Button>
            </span>
          </div>
        </div>
      )}
      <main className="max-w-6xl mx-auto px-4 mt-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
      <h1 className="sr-only">Your climate dashboard</h1>
      
      <LogFootprintModal 
        isOpen={isLogOpen} 
        onClose={() => setIsLogOpen(false)} 
      />
        
        {/* LEFT COLUMN */}
        <div className="lg:col-span-1 space-y-6">
          <CarbonOverview />
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
          >
            <Card className="border-3 border-black shadow-[4px_4px_0px_0px_#000000]">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg font-black text-slate-950 flex items-center gap-2">
                    <TrendingDown className="h-5 w-5 text-[#00CC66]" />
                    Analytics & Goals
                  </CardTitle>
                  <div className="flex border-2 border-black rounded-lg overflow-hidden text-[10px] font-black shrink-0">
                    <button
                      id="tab-projection-btn"
                      onClick={() => setActiveTab('projection')}
                      className={`px-2 py-0.5 border-r-2 border-black transition-colors ${
                        activeTab === 'projection' ? 'bg-[#FFD53D]' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      Projection
                    </button>
                    <button
                      id="tab-history-btn"
                      onClick={() => setActiveTab('history')}
                      className={`px-2 py-0.5 transition-colors ${
                        activeTab === 'history' ? 'bg-[#B288FF]' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      History
                    </button>
                  </div>
                </div>
                <CardDescription>
                  {activeTab === 'projection' 
                    ? 'Your annual emissions over 5 years, with and without the actions you selected.' 
                    : 'Historical carbon progression and logged calculations.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-2 space-y-4">
                {activeTab === 'projection' ? (
                  <PredictiveChart currentMonthly={store.footprint.monthlyTotal} reducedMonthly={store.simulation.newFootprint} />
                ) : (
                  <div className="space-y-4">
                    <HistoryChart history={store.history} />

                    {/* History Analytics Summary */}
                    {store.history.length >= 2 ? (
                      (() => {
                        const baseline = store.history[0].monthlyTotal;
                        const latest = store.history[store.history.length - 1].monthlyTotal;
                        const pctChange = baseline > 0 ? Math.round(((latest - baseline) / baseline) * 100) : 0;
                        const isReduction = pctChange < 0;
                        return (
                          <div className="p-3 bg-slate-50 border-2 border-black rounded-xl flex items-center justify-between gap-2">
                            <div>
                              <span className="text-[9px] uppercase tracking-wider text-slate-500 font-extrabold block">Change over time</span>
                              <div className="flex items-center gap-1 mt-0.5">
                                {isReduction ? (
                                  <TrendingDown className="h-4 w-4 text-emerald-500" />
                                ) : (
                                  <TrendingUp className="h-4 w-4 text-rose-500" />
                                )}
                                <span className={`text-xs font-black ${isReduction ? 'text-emerald-700' : 'text-rose-700'}`}>
                                  {isReduction ? '' : '+'}{pctChange}% ({latest - baseline} kg)
                                </span>
                              </div>
                            </div>
                            <Button
                              id="log-entry-btn"
                              onClick={() => setIsLogOpen(true)}
                              variant="primary"
                              size="sm"
                              className="h-8 border-2 border-black text-[9px] font-black px-2.5 shrink-0"
                            >
                              <Plus className="h-3.5 w-3.5 mr-1" />
                              Log Entry
                            </Button>
                          </div>
                        );
                      })()
                    ) : (
                      <div className="flex justify-end">
                        <Button
                          id="log-entry-btn"
                          onClick={() => setIsLogOpen(true)}
                          variant="primary"
                          size="sm"
                          className="h-8 border-2 border-black text-[9px] font-black px-2.5"
                        >
                          <Plus className="h-3.5 w-3.5 mr-1" />
                          Log Entry
                        </Button>
                      </div>
                    )}

                    {/* Logged Entries List */}
                    <div className="space-y-2 border-t-2 border-dashed border-slate-200 pt-3">
                      <span className="text-[10px] uppercase tracking-wider text-slate-950 font-black block">Logged Months</span>
                      <div className="max-h-[150px] overflow-y-auto space-y-1.5 pr-1">
                        {store.history.slice().reverse().map((entry) => {
                          const [year, month] = entry.date.split('-');
                          const dateObj = new Date(parseInt(year), parseInt(month) - 1, 1);
                          const dateStr = dateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                          return (
                            <div key={entry.id} className="flex items-center justify-between border border-black p-2 bg-white rounded-lg text-xs font-bold shadow-[1px_1px_0px_0px_#000000]">
                              <div className="flex items-center gap-1.5">
                                <Calendar className="h-3.5 w-3.5 text-slate-500" />
                                <span>{dateStr}</span>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="font-extrabold text-slate-900">{entry.monthlyTotal} kg</span>
                                <button
                                  onClick={() => handleDeleteHistory(entry.id)}
                                  className="p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded transition-all"
                                  aria-label={`Delete entry for ${dateStr}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* MIDDLE & RIGHT COLUMNS */}
        <div className="lg:col-span-2 space-y-6">
          <ActionRecommendations />
          <AILoggerPanel />
          <ChallengeTracker />
        </div>
      </main>
    </div>
  );
}
