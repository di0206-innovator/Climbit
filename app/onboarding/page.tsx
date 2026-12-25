'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import { 
  GraduationCap, Briefcase, User, Home, Building2, School, 
  Bike, Bus, Car, Carrot, Egg, Soup, Drumstick,
  Package, ShoppingBag, Truck, Zap, Train, Plane, Map,
  Wind, Snowflake, ArrowLeft, ArrowRight, Pencil
} from 'lucide-react';
import Button from '../../components/ui/button';
import Progress from '../../components/ui/progress';
import { OnboardingAnswers } from '../../types';
import { onboardingSchema } from '../../lib/validation/schemas';
import { calculateFootprint, rankActions, generateChallenge } from '../../lib/carbon';
import { getSupabaseToken, isSupabaseConfigured, saveUserProfile } from '../../lib/supabase';
import { ANSWERS_KEY, markSynced, reconcileOwner } from '../../lib/session';
import { useClimbitStore } from '../../lib/store';
import { currentMonth, recordMonth, removeSampleHistory } from '../../lib/history';

interface QuestionOption {
  value: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}

interface Question {
  key: keyof OnboardingAnswers;
  question: string;
  description: string;
  options: QuestionOption[];
}

const QUESTIONS: Question[] = [
  {
    key: 'role',
    question: 'What is your primary daily occupation?',
    description: 'This helps us understand your weekday commute routines and typical schedule.',
    options: [
      { value: 'student', label: 'Student', icon: GraduationCap, description: 'University, high school, or vocational studies.' },
      { value: 'professional', label: 'Working Professional', icon: Briefcase, description: 'Office, hybrid, or remote corporate roles.' },
      { value: 'other', label: 'Other', icon: User, description: 'Freelancer, homemaker, retired, or custom schedule.' }
    ]
  },
  {
    key: 'livingStyle',
    question: 'What is your current living arrangement?',
    description: 'Household size and structure significantly affect heating, cooling, and shared energy.',
    options: [
      { value: 'hostel', label: 'Hostel / Dormitory', icon: School, description: 'Shared student housing or boarding room.' },
      { value: 'family_home', label: 'Family Home', icon: Home, description: 'Living with parents, children, or extended family.' },
      { value: 'independent', label: 'Independent Living', icon: Building2, description: 'Living alone, with a partner, or housemates.' }
    ]
  },
  {
    key: 'commuteMode',
    question: 'How do you primarily commute to work or classes?',
    description: 'Daily transportation is typically one of the highest individual emission sources.',
    options: [
      { value: 'walk_cycle', label: 'Walk or Cycle', icon: Bike, description: 'Zero-emission muscle power. Best for local trips.' },
      { value: 'public_transit', label: 'Public Transit', icon: Bus, description: 'Metro trains, commuter rails, or local buses.' },
      { value: 'personal_vehicle', label: 'Personal Vehicle', icon: Car, description: 'Single passenger driving, motorbike, or hybrid cars.' },
      { value: 'cab', label: 'Cab or Ride-Hailing', icon: Truck, description: 'Taxis, Uber, Lyft, or similar personal ride services.' }
    ]
  },
  {
    key: 'dietPattern',
    question: 'Which option best describes your daily diet?',
    description: 'Food production (especially livestock) has a heavy carbon and land-use footprint.',
    options: [
      { value: 'vegan', label: 'Plant-Based / Vegan', icon: Carrot, description: 'Zero animal product consumption.' },
      { value: 'vegetarian', label: 'Vegetarian', icon: Egg, description: 'No meat, but includes dairy, honey, and eggs.' },
      { value: 'flexitarian', label: 'Flexitarian / Low-Meat', icon: Soup, description: 'Mostly plant-based, eating meat occasionally.' },
      { value: 'meat_heavy', label: 'Meat-Heavy', icon: Drumstick, description: 'Frequent meat consumption, including beef and pork.' }
    ]
  },
  {
    key: 'deliveryFrequency',
    question: 'How often do you order food or package deliveries?',
    description: 'Logistical sorting, single-use containers, and courier trips compound quickly.',
    options: [
      { value: 'rarely', label: 'Rarely / Never', icon: Package, description: 'Cooking at home, dining out, or picking up in person.' },
      { value: 'weekly', label: 'Weekly', icon: ShoppingBag, description: '1–2 delivery boxes or restaurant orders per week.' },
      { value: 'multiple_times_weekly', label: 'Few times a week', icon: Truck, description: '3–4 deliveries weekly. Regular ordering habit.' },
      { value: 'daily', label: 'Daily', icon: Zap, description: 'Daily food delivery or frequent e-commerce packages.' }
    ]
  },
  {
    key: 'travelFrequency',
    question: 'How often do you travel by flight or long-distance transit?',
    description: 'Aviation and long-distance travel burn significant fossil fuels.',
    options: [
      { value: 'rarely', label: 'Rarely', icon: Train, description: 'Mainly local travel, high-speed rail, or zero flights.' },
      { value: 'occasionally', label: 'Occasionally', icon: Map, description: '1–3 domestic or international flights per year.' },
      { value: 'frequently', label: 'Frequently', icon: Plane, description: 'Monthly flights for business or leisure.' }
    ]
  },
  {
    key: 'acUsageProxy',
    question: 'How much do you run your Air Conditioner?',
    description: 'Cooling units draw heavy grid electricity loads during hot seasons.',
    options: [
      { value: 'none', label: 'None / Fan only', icon: Wind, description: 'Rely on natural ventilation or simple ceiling fans.' },
      { value: 'low', label: 'Low (1–2 hrs/day)', icon: Wind, description: 'Short cooling bursts, mainly before bedtime.' },
      { value: 'medium', label: 'Medium (3–6 hrs/day)', icon: Snowflake, description: 'Consistent cooling during warm hours of the day.' },
      { value: 'high', label: 'High (6+ hrs/day)', icon: Snowflake, description: 'Nearly constant cooling active in your living area.' }
    ]
  },
  {
    key: 'electricityUsageProxy',
    question: 'What is your home electricity profile?',
    description: 'Reflects your general household appliance load and electricity spending.',
    options: [
      { value: 'low', label: 'Low / Energy-Conscious', icon: Zap, description: 'Unplugging idle gear, using energy-saver LEDs.' },
      { value: 'medium', label: 'Medium / Standard', icon: Zap, description: 'Standard consumer profile with typical active appliances.' },
      { value: 'high', label: 'High / Heavy Load', icon: Zap, description: 'Large home, high-load geysers, multiple TVs or servers.' }
    ]
  }
];

export default function Onboarding() {
  const router = useRouter();
  const { isLoaded, userId, getToken } = useAuth();
  const setOnboardingStep = useClimbitStore((state) => state.setOnboardingStep);
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<OnboardingAnswers>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set while changing one answer from the review screen
  const [editing, setEditing] = useState(false);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reviewHeadingRef = useRef<HTMLHeadingElement>(null);
  const optionsRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Sync step count with global header
  useEffect(() => {
    setOnboardingStep(currentStep);
  }, [currentStep, setOnboardingStep]);

  const isReview = currentStep === QUESTIONS.length;
  const question = QUESTIONS[Math.min(currentStep, QUESTIONS.length - 1)];
  const progressPercent = Math.round((currentStep / QUESTIONS.length) * 100);

  useEffect(() => () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
  }, []);

  // Focus on the first option when step changes to support keyboard navigation
  useEffect(() => {
    if (currentStep === QUESTIONS.length) reviewHeadingRef.current?.focus();
    else optionsRefs.current[0]?.focus();
  }, [currentStep]);

  const goTo = (step: number) => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    setCurrentStep(step);
  };

  const handleNext = () => {
    goTo(editing ? QUESTIONS.length : currentStep + 1);
    setEditing(false);
  };

  const handleSelect = (value: string) => {
    setAnswers({ ...answers, [question.key]: value });
    // Auto-advance after a short pause so the selection is visible
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    advanceTimer.current = setTimeout(handleNext, 150);
  };

  const handleEdit = (step: number) => {
    setEditing(true);
    goTo(step);
  };

  const handleBack = () => {
    setEditing(false);
    if (currentStep > 0) goTo(currentStep - 1);
  };

  const handleKeyDown = (e: React.KeyboardEvent, idx: number, value: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelect(value);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = (idx + 1) % question.options.length;
      optionsRefs.current[nextIdx]?.focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx = (idx - 1 + question.options.length) % question.options.length;
      optionsRefs.current[prevIdx]?.focus();
    } else if (e.key === 'Backspace' && currentStep > 0) {
      e.preventDefault();
      handleBack();
    }
  };

  const handleSubmit = async () => {
    // Validate with Zod schema
    const validation = onboardingSchema.safeParse(answers);
    if (!validation.success) {
      setError('Some answers are missing. Please review them and try again.');
      return;
    }
    const finalAnswers = validation.data;

    setError(null);
    setLoading(true);

    try {
      // Always save answers locally for immediate UX
      if (isLoaded) reconcileOwner(userId);
      localStorage.setItem(ANSWERS_KEY, JSON.stringify(finalAnswers));
      markSynced(false);

      const calculatedFootprint = calculateFootprint(finalAnswers);
      const ranked = rankActions(finalAnswers, calculatedFootprint);
      const generatedChallenge = generateChallenge(finalAnswers, ranked);

      const currentHistory = recordMonth(
        removeSampleHistory(useClimbitStore.getState().history),
        currentMonth(),
        calculatedFootprint.monthlyTotal,
        finalAnswers,
      );

      // Save to global store
      const selected = ranked.length > 0 ? [ranked[0].id] : [];
      useClimbitStore.getState().setHistory(currentHistory);
      useClimbitStore.getState().setSelectedActions(selected);
      // Progress and AI text from an earlier attempt no longer match
      useClimbitStore.setState({ completedMilestones: [], profileSummary: null, recExplanation: null, objection: null, weeklyReflection: null });

      // If this fails, the dashboard retries and tells the user when it can't sync
      if (userId && isSupabaseConfigured()) {
        try {
          const result = await saveUserProfile(await getSupabaseToken(getToken), userId, {
            answers_json: finalAnswers,
            footprint_json: calculatedFootprint,
            challenge_json: generatedChallenge,
            ranked_actions_json: ranked,
            selected_actions: selected,
            completed_milestones: [],
            history_json: currentHistory
          });
          if (result.status === 'saved') markSynced(true);
        } catch (err) {
          console.error('Could not save answers to Supabase:', err);
        }
      }
      router.push('/dashboard');
    } catch (err) {
      console.error('Error saving onboarding answers:', err);
      setError("We couldn't save your answers in this browser. Allow site storage and try again.");
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen neo-grid text-slate-950 selection:bg-emerald-500/30">
      {/* Main Flow */}
      <main className="flex-1 flex flex-col justify-center items-center px-4 py-8 max-w-4xl mx-auto w-full">
        {loading ? (
          <div role="status" className="flex flex-col items-center gap-3">
            <div className="h-10 w-10 border-4 border-black border-t-[#00CC66] rounded-full animate-spin" />
            <span className="font-extrabold text-sm">Saving your answers...</span>
          </div>
        ) : isReview ? (
          <div className="w-full max-w-2xl space-y-6">
            <div>
              <h1 ref={reviewHeadingRef} tabIndex={-1} className="text-2xl md:text-3xl font-black tracking-tight outline-none mb-2">
                Review your answers
              </h1>
              <p className="text-sm font-semibold text-slate-700">Change anything that isn&apos;t right, then see your results.</p>
            </div>
            <ul className="bg-white border-3 border-black rounded-2xl divide-y-2 divide-slate-200 shadow-[3px_3px_0px_0px_#000000]">
              {QUESTIONS.map((q, step) => (
                <li key={q.key} className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <span className="text-xs font-semibold text-slate-600 block">{q.question}</span>
                    <span className="text-sm font-extrabold">
                      {q.options.find((o) => o.value === answers[q.key])?.label ?? 'Not answered'}
                    </span>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleEdit(step)} aria-label={`Change answer: ${q.question}`}>
                    <Pencil className="h-3.5 w-3.5 mr-1" />
                    Change
                  </Button>
                </li>
              ))}
            </ul>
            {error && <p role="alert" className="text-sm font-bold text-red-700">{error}</p>}
            <div className="flex justify-between">
              <Button variant="outline" onClick={handleBack}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
              <Button id="onboarding-submit-btn" onClick={handleSubmit}>
                See my results
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </div>
        ) : (
          <div className="w-full space-y-8">
            {/* Progress bar */}
            <div className="space-y-3">
              <Progress aria-label="Questions completed" value={progressPercent} className="h-4" barClassName="bg-[#00CC66]" />
              <div className="flex justify-between text-[10px] text-slate-800 font-extrabold tracking-wider uppercase">
                <span>Start</span>
                <span>{progressPercent}% Complete</span>
                <span>Results</span>
              </div>
            </div>

            {/* Question Card */}
            <div className="space-y-6">
              <div className="text-center md:text-left">
                <h1 className="text-2xl md:text-3xl font-black text-slate-950 tracking-tight leading-snug mb-2">
                  {question.question}
                </h1>
                <p className="text-sm font-semibold text-slate-700 max-w-xl">
                  {question.description}
                </p>
              </div>

              {/* Grid of Options */}
              <div className="grid md:grid-cols-3 gap-5" role="radiogroup" aria-label={question.question}>
                {question.options.map((opt, idx) => {
                  const Icon = opt.icon;
                  const isSelected = answers[question.key] === opt.value;

                  return (
                    <button
                      key={opt.value}
                      ref={(el) => {
                        optionsRefs.current[idx] = el;
                      }}
                      role="radio"
                      aria-checked={isSelected}
                      id={`opt-${question.key}-${opt.value}`}
                      onClick={() => handleSelect(opt.value)}
                      onKeyDown={(e) => handleKeyDown(e, idx, opt.value)}
                      className={`flex flex-col text-left p-5 border-3 border-black select-none outline-none transition-all duration-100 ${
                        isSelected
                          ? 'bg-[#FFD53D] translate-x-[2px] translate-y-[2px] shadow-none'
                          : 'bg-white hover:bg-slate-50 hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[4px_4px_0px_0px_#000000] shadow-[3px_3px_0px_0px_#000000]'
                      } rounded-2xl focus-visible:ring-3 focus-visible:ring-black`}
                    >
                      <div className="flex items-center gap-3 mb-3">
                        <div className={`h-9 w-9 rounded-xl flex items-center justify-center border-2 border-black transition-colors ${
                          isSelected
                            ? 'bg-white text-slate-950'
                            : 'bg-slate-50 text-slate-800'
                        }`}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="font-extrabold text-sm text-slate-950">
                          {opt.label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 font-bold leading-relaxed">
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stepper Buttons */}
            <div className="flex justify-between items-center pt-6 border-t-3 border-black mt-4">
              <Button
                variant="outline"
                size="md"
                onClick={handleBack}
                disabled={currentStep === 0}
                className="flex items-center gap-2"
                id="onboarding-prev-btn"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <div className="hidden sm:block text-xs text-slate-800 font-bold bg-white border-2 border-black px-3 py-1 rounded-xl shadow-[2px_2px_0px_0px_#000000]">
                Tip: Use <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-black font-bold text-[10px]">Tab</kbd> and <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-black font-bold text-[10px]">Arrows</kbd>
              </div>
              <Button
                onClick={handleNext}
                disabled={!answers[question.key]}
                className="flex items-center gap-2"
                id="onboarding-next-btn"
              >
                {editing ? 'Back to review' : 'Next'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
