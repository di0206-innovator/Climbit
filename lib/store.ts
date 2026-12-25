import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { OnboardingAnswers, FootprintResult, RecommendationResult, ChallengeResult, SimulatorResult, FootprintHistoryEntry, ActivityLogEntry } from '../types';
import type { ProfileSummary, RecommendationExplanation, ObjectionHandler, WeeklyReflection, CarbonExtraction } from './validation/ai';

interface ClimbitState {
  answers: OnboardingAnswers | null;
  footprint: FootprintResult | null;
  rankedActions: RecommendationResult[];
  challenge: ChallengeResult | null;
  selectedActions: string[];
  simulation: SimulatorResult | null;
  completedMilestones: number[];
  
  profileSummary: ProfileSummary | null;
  recExplanation: RecommendationExplanation | null;
  objection: ObjectionHandler | null;
  weeklyReflection: WeeklyReflection | null;
  
  isHandlingObjection: boolean;
  
  isScanning: boolean;
  scanResult: CarbonExtraction | null;
  scanError: string | null;
  
  isListening: boolean;
  voiceResult: CarbonExtraction | null;
  voiceError: string | null;

  onboardingStep: number;
  setOnboardingStep: (step: number) => void;

  history: FootprintHistoryEntry[];
  addHistoryEntry: (entry: FootprintHistoryEntry) => void;
  deleteHistoryEntry: (id: string) => void;
  setHistory: (history: FootprintHistoryEntry[]) => void;

  activityLog: ActivityLogEntry[];
  setActivityLog: (log: ActivityLogEntry[]) => void;
  resetUserData: () => void;

  setCoreData: (answers: OnboardingAnswers, footprint: FootprintResult, ranked: RecommendationResult[], challenge: ChallengeResult) => void;
  setSelectedActions: (actions: string[]) => void;
  setSimulation: (simulation: SimulatorResult) => void;
  toggleMilestone: (week: number) => void;
  
  setProfileSummary: (summary: ProfileSummary) => void;
  setRecExplanation: (exp: RecommendationExplanation) => void;
  setObjection: (obj: ObjectionHandler | null) => void;
  setWeeklyReflection: (ref: WeeklyReflection) => void;
  setIsHandlingObjection: (val: boolean) => void;
  
  setVisionState: (state: Partial<LoggerState>) => void;
  setVoiceState: (state: Partial<LoggerState>) => void;
}

type LoggerState = Pick<ClimbitState, 'isScanning' | 'scanResult' | 'scanError' | 'isListening' | 'voiceResult' | 'voiceError'>;

const initialUserData = {
  answers: null,
  footprint: null,
  rankedActions: [],
  challenge: null,
  selectedActions: [],
  simulation: null,
  completedMilestones: [],
  history: [],
  activityLog: [],
  profileSummary: null,
  recExplanation: null,
  objection: null,
  weeklyReflection: null,
  isHandlingObjection: false,
  isScanning: false,
  scanResult: null,
  scanError: null,
  isListening: false,
  voiceResult: null,
  voiceError: null,
} satisfies Partial<ClimbitState>;

export const useClimbitStore = create<ClimbitState>()(
  persist(
    (set) => ({
      ...initialUserData,
      onboardingStep: 0,
      setOnboardingStep: (step) => set({ onboardingStep: step }),

      addHistoryEntry: (entry) => set((state) => {
        const filtered = state.history.filter((h) => h.date !== entry.date);
        const updated = [...filtered, entry].sort((a, b) => a.date.localeCompare(b.date));
        return { history: updated };
      }),
      deleteHistoryEntry: (id) => set((state) => ({
        history: state.history.filter((h) => h.id !== id)
      })),
      setHistory: (history) => set({ history: [...history].sort((a, b) => a.date.localeCompare(b.date)) }),

      setActivityLog: (activityLog) => set({ activityLog }),
      resetUserData: () => set(initialUserData),

      setCoreData: (answers, footprint, ranked, challenge) => set({ answers, footprint, rankedActions: ranked, challenge }),
      setSelectedActions: (actions) => set({ selectedActions: actions }),
      setSimulation: (simulation) => set({ simulation }),
      toggleMilestone: (week) => set((state) => {
        const isDone = !state.completedMilestones.includes(week);
        return {
          completedMilestones: isDone 
            ? [...state.completedMilestones, week] 
            : state.completedMilestones.filter((m) => m !== week)
        };
      }),
      
      setProfileSummary: (summary) => set({ profileSummary: summary }),
      setRecExplanation: (exp) => set({ recExplanation: exp }),
      setObjection: (obj) => set({ objection: obj }),
      setWeeklyReflection: (ref) => set({ weeklyReflection: ref }),
      setIsHandlingObjection: (val) => set({ isHandlingObjection: val }),
      
      setVisionState: (updates) => set(updates),
      setVoiceState: (updates) => set(updates),
    }),
    {
      name: 'climbit-storage',
      partialize: (state) => ({
        answers: state.answers,
        footprint: state.footprint,
        rankedActions: state.rankedActions,
        challenge: state.challenge,
        selectedActions: state.selectedActions,
        simulation: state.simulation,
        completedMilestones: state.completedMilestones,
        profileSummary: state.profileSummary,
        onboardingStep: state.onboardingStep,
        history: state.history,
        activityLog: state.activityLog,
      }),
    }
  )
);
