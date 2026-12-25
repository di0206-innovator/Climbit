'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, Calendar, Bike, Bus, Car, Truck, Carrot, Egg, Soup, Drumstick, Wind, Snowflake, Zap, Package, ShoppingBag, Train, Plane, Map, Info } from 'lucide-react';
import Button from '../ui/button';
import OptionGroup, { type Option } from '../ui/option-group';
import { useClimbitStore } from '../../lib/store';
import { OnboardingAnswers } from '../../types';
import { calculateFootprint } from '../../lib/carbon';
import { currentMonth, recordMonth } from '../../lib/history';

const COMMUTE_OPTIONS: Option<OnboardingAnswers['commuteMode']>[] = [
  { value: 'walk_cycle', label: 'Walk/Bike', icon: Bike },
  { value: 'public_transit', label: 'Transit', icon: Bus },
  { value: 'personal_vehicle', label: 'Car', icon: Car },
  { value: 'cab', label: 'Cab', icon: Truck },
];
const DIET_OPTIONS: Option<OnboardingAnswers['dietPattern']>[] = [
  { value: 'vegan', label: 'Vegan', icon: Carrot },
  { value: 'vegetarian', label: 'Veg', icon: Egg },
  { value: 'flexitarian', label: 'Flexi', icon: Soup },
  { value: 'meat_heavy', label: 'Meat', icon: Drumstick },
];
const AC_OPTIONS: Option<OnboardingAnswers['acUsageProxy']>[] = [
  { value: 'none', label: 'Fan Only', icon: Wind },
  { value: 'low', label: 'Low', icon: Wind },
  { value: 'medium', label: 'Med', icon: Snowflake },
  { value: 'high', label: 'High', icon: Snowflake },
];
const ELECTRICITY_OPTIONS: Option<OnboardingAnswers['electricityUsageProxy']>[] = [
  { value: 'low', label: 'Low Load', icon: Zap },
  { value: 'medium', label: 'Standard', icon: Zap },
  { value: 'high', label: 'Heavy Load', icon: Zap },
];
const DELIVERY_OPTIONS: Option<OnboardingAnswers['deliveryFrequency']>[] = [
  { value: 'rarely', label: 'Rarely', icon: Package },
  { value: 'weekly', label: 'Weekly', icon: ShoppingBag },
  { value: 'multiple_times_weekly', label: '3-4/wk', icon: Truck },
  { value: 'daily', label: 'Daily', icon: Zap },
];
const TRAVEL_OPTIONS: Option<OnboardingAnswers['travelFrequency']>[] = [
  { value: 'rarely', label: 'Rarely', icon: Train },
  { value: 'occasionally', label: '1-3 flights/yr', icon: Map },
  { value: 'frequently', label: 'Monthly flights', icon: Plane },
];

interface LogFootprintModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function LogFootprintModal({ isOpen, onClose }: LogFootprintModalProps) {
  const store = useClimbitStore();
  const currentAnswers = store.answers;

  const [date, setDate] = useState('');
  const [commute, setCommute] = useState<OnboardingAnswers['commuteMode']>('walk_cycle');
  const [diet, setDiet] = useState<OnboardingAnswers['dietPattern']>('vegan');
  const [ac, setAc] = useState<OnboardingAnswers['acUsageProxy']>('none');
  const [electricity, setElectricity] = useState<OnboardingAnswers['electricityUsageProxy']>('low');
  const [delivery, setDelivery] = useState<OnboardingAnswers['deliveryFrequency']>('rarely');
  const [travel, setTravel] = useState<OnboardingAnswers['travelFrequency']>('rarely');
  const [formError, setFormError] = useState<string | null>(null);

  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Load current profile settings as defaults
  useEffect(() => {
    if (isOpen) {
      // Default to current month
      setDate(currentMonth());
      setFormError(null);

      if (currentAnswers) {
        setCommute(currentAnswers.commuteMode);
        setDiet(currentAnswers.dietPattern);
        setAc(currentAnswers.acUsageProxy);
        setElectricity(currentAnswers.electricityUsageProxy);
        setDelivery(currentAnswers.deliveryFrequency);
        setTravel(currentAnswers.travelFrequency);
      }
    }
  }, [isOpen, currentAnswers]);

  // Move focus into the dialog, and back to where it was on close
  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();
    return () => previouslyFocused?.focus();
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'Tab') {
        // Keep focus inside the dialog
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]):not([tabindex="-1"]), select');
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const inside = dialogRef.current?.contains(document.activeElement);
        if (e.shiftKey && (!inside || document.activeElement === first)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Generate selectable months (past 12 months)
  const getMonthOptions = () => {
    const options = [];
    const currentDate = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
      const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      options.push({ val, label });
    }
    return options;
  };

  const handleSave = () => {
    if (!/^\d{4}-\d{2}$/.test(date)) {
      setFormError('Please select a target month before logging.');
      return;
    }

    const payloadAnswers: OnboardingAnswers = {
      role: currentAnswers?.role || 'other',
      livingStyle: currentAnswers?.livingStyle || 'independent',
      commuteMode: commute,
      dietPattern: diet,
      acUsageProxy: ac,
      electricityUsageProxy: electricity,
      deliveryFrequency: delivery,
      travelFrequency: travel,
    };

    try {
      // Calculate footprint using current carbon formulas
      const result = calculateFootprint(payloadAnswers);
      store.setHistory(recordMonth(store.history, date, result.monthlyTotal, payloadAnswers));
      setFormError(null);
      onClose();
    } catch {
      setFormError('Could not save this footprint entry. Please try again.');
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div ref={dialogRef} className="relative w-full max-w-lg bg-white border-3 border-black rounded-3xl shadow-[5px_5px_0px_0px_#000000] p-6 max-h-[90vh] overflow-y-auto space-y-5">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-black pb-3">
          <h2 id="modal-title" className="text-xl font-black text-slate-950 flex items-center gap-2">
            <Calendar className="h-5 w-5 text-[#B288FF]" />
            Log Monthly Footprint
          </h2>
          <button 
            ref={closeButtonRef}
            onClick={onClose}
            className="p-1 rounded-lg border-2 border-black bg-white hover:bg-slate-100 shadow-[1px_1px_0px_0px_#000000] hover:translate-x-[0.5px] hover:translate-y-[0.5px] hover:shadow-none transition-all outline-none focus-visible:ring-2 focus-visible:ring-black"
            aria-label="Close modal"
          >
            <X className="h-4.5 w-4.5 text-slate-950" />
          </button>
        </div>

        {/* Form Body */}
        <div className="space-y-4 text-xs font-bold text-slate-900">
          
          {/* Select Month */}
          <div className="space-y-1.5">
            <label htmlFor="log-month" className="text-slate-950 uppercase tracking-wider text-[10px] font-black">
              Target Month
            </label>
            <select
              id="log-month"
              value={date}
              aria-invalid={Boolean(formError && !/^\d{4}-\d{2}$/.test(date))}
              onChange={(e) => {
                setDate(e.target.value);
                if (formError) setFormError(null);
              }}
              className="w-full p-2.5 bg-white border-2 border-black rounded-xl font-extrabold outline-none shadow-[2px_2px_0px_0px_#000000] focus:shadow-none focus:translate-x-[1px] focus:translate-y-[1px] transition-all"
            >
              {getMonthOptions().map((opt) => (
                <option key={opt.val} value={opt.val}>
                  {opt.label}
                </option>
              ))}
            </select>
            {store.history.some((h) => h.date === date) && (
              <p id="log-replace-note" className="text-[10px] font-bold text-red-700">
                You already logged this month. Saving replaces that entry.
              </p>
            )}
          </div>

          <div className="border-t-2 border-dashed border-slate-200 pt-3 space-y-4">
            <div className="p-3 bg-emerald-50/50 border border-emerald-500/30 rounded-xl text-[10px] font-bold text-emerald-800 leading-normal flex items-start gap-2">
              <Info className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>We prefilled your answers below with your current onboarding profile. Modify only what differed during this target month.</span>
            </div>

            <OptionGroup label="Commute Mode" options={COMMUTE_OPTIONS} value={commute} onChange={setCommute} />
            <OptionGroup label="Diet" options={DIET_OPTIONS} value={diet} onChange={setDiet} />
            <OptionGroup label="Air Conditioning" options={AC_OPTIONS} value={ac} onChange={setAc} />
            <OptionGroup label="Household Electricity" options={ELECTRICITY_OPTIONS} value={electricity} onChange={setElectricity} />
            <OptionGroup label="Food & Package Delivery" options={DELIVERY_OPTIONS} value={delivery} onChange={setDelivery} />
            <OptionGroup label="Long Distance Flights" options={TRAVEL_OPTIONS} value={travel} onChange={setTravel} />
          </div>
        </div>

        {/* Footer Actions */}
        {formError && (
          <p role="alert" className="text-xs font-bold text-red-700 bg-red-50 border-2 border-red-700 rounded-xl px-3 py-2">
            {formError}
          </p>
        )}
        <div className="flex justify-end gap-3 border-t-2 border-black pt-4">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={onClose} 
            className="border-2"
          >
            Cancel
          </Button>
          <Button 
            variant="primary" 
            size="sm" 
            onClick={handleSave} 
            className="border-2 border-black"
          >
            Calculate & Log
          </Button>
        </div>
      </div>
    </div>
  );
}
