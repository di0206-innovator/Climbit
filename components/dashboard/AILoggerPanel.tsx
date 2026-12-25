import React, { useRef, useEffect, useState } from 'react';
import { Camera, UploadCloud, Mic, Plus, Trash2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { useClimbitStore } from '../../lib/store';
import { extractCarbonFromImage } from '../../app/actions/vision';
import { extractCarbonFromVoice } from '../../app/actions/voice';
import { imageToJpegBase64 } from '../../lib/image';
import Button from '../ui/button';
import type { ActionError, ActionResult } from '../../lib/action-result';
import type { CarbonExtraction } from '../../lib/validation/ai';
import confetti from 'canvas-confetti';
import { motion, AnimatePresence } from 'framer-motion';

// Web Speech API Types
interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}
interface SpeechRecognitionEvent extends Event {
  results: { [index: number]: { [index: number]: { transcript: string } } };
}
interface SpeechRecognition extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
}
declare global {
  interface Window {
    SpeechRecognition?: { new (): SpeechRecognition };
    webkitSpeechRecognition?: { new (): SpeechRecognition };
  }
}

const ERROR_MESSAGES: Record<ActionError, string> = {
  unauthorized: 'Log in to use the AI Auto-Logger.',
  rate_limited: "You've made a lot of requests. Wait a minute and try again.",
  busy: 'The AI service is busy right now. Wait a minute and try again.',
  unreadable: "We couldn't find an activity or purchase to estimate. Try a clearer photo or say what you did.",
  failed: "We couldn't analyze that. Please try again.",
};

const CLEAR_RESULTS = { scanResult: null, scanError: null, voiceResult: null, voiceError: null };

export default function AILoggerPanel() {
  const store = useClimbitStore();
  const { isScanning, scanResult, scanError, isListening, voiceResult, voiceError, activityLog } = store;
  const [isAnalyzingVoice, setIsAnalyzingVoice] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  // Replies to anything but the latest request are ignored, e.g. after cancelling
  const requestRef = useRef(0);
  const isBusy = isScanning || isListening || isAnalyzingVoice;

  useEffect(() => {
    const request = requestRef;
    return () => {
      request.current++;
      recognitionRef.current?.abort();
      useClimbitStore.getState().setVoiceState({ isListening: false, isScanning: false });
    };
  }, []);

  const cancel = () => {
    requestRef.current++;
    recognitionRef.current?.abort();
    setIsAnalyzingVoice(false);
    store.setVoiceState({ isListening: false, isScanning: false });
  };

  /** Runs an extraction and returns its outcome, or null if it was cancelled meanwhile. */
  const run = async (request: () => Promise<ActionResult<CarbonExtraction>>) => {
    const id = requestRef.current;
    const result = await request().catch((err): ActionResult<CarbonExtraction> => {
      console.error('Analysis failed:', err);
      return { ok: false, error: 'failed' };
    });
    return id === requestRef.current ? result : null;
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow choosing the same file again
    if (!file) return;

    const id = ++requestRef.current;
    store.setVisionState({ ...CLEAR_RESULTS, isScanning: true });
    const image = await imageToJpegBase64(file).catch(() => null);
    if (id !== requestRef.current) return;
    if (!image) {
      store.setVisionState({ isScanning: false, scanError: "This image can't be opened. Try a JPG or PNG." });
      return;
    }
    const result = await run(() => extractCarbonFromImage(image, 'image/jpeg'));
    if (!result) return;
    store.setVisionState({
      isScanning: false,
      ...(result.ok ? { scanResult: result.data } : { scanError: ERROR_MESSAGES[result.error] }),
    });
  };

  const saveResult = () => {
    if (!currentResult) return;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    store.setActivityLog([
      {
        id: crypto.randomUUID(),
        date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
        category: currentResult.category,
        description: currentResult.extractedText,
        kg: currentResult.inferredCarbonImpact,
      },
      ...activityLog,
    ]);
    store.setVisionState(CLEAR_RESULTS);
    confetti({ particleCount: 50, spread: 60, colors: ['#9333EA', '#00CC66'], disableForReducedMotion: true });
  };

  const startVoiceLogging = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      store.setVoiceState({ voiceError: "Your browser doesn't support speech recognition." });
      return;
    }

    const id = ++requestRef.current;
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      store.setVoiceState({ ...CLEAR_RESULTS, isListening: true });
    };

    recognition.onresult = async (event: SpeechRecognitionEvent) => {
      if (id !== requestRef.current) return;
      store.setVoiceState({ isListening: false });
      const transcript = event.results[0][0].transcript.trim();
      if (!transcript) {
        store.setVoiceState({ voiceError: "We didn't hear anything. Try again." });
        return;
      }
      setIsAnalyzingVoice(true);
      const result = await run(() => extractCarbonFromVoice(transcript.slice(0, 500)));
      if (!result) return;
      setIsAnalyzingVoice(false);
      store.setVoiceState(result.ok ? { voiceResult: result.data } : { voiceError: ERROR_MESSAGES[result.error] });
    };

    recognition.onend = () => {
      store.setVoiceState({ isListening: false });
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      store.setVoiceState({ isListening: false });
      if (event.error === 'aborted') return;
      const message =
        event.error === 'not-allowed' ? 'Allow microphone access in your browser to use voice logging.'
        : event.error === 'no-speech' ? "We didn't hear anything. Try again."
        : "Voice recording didn't work. Please try again.";
      store.setVoiceState({ voiceError: message });
    };

    recognition.start();
  };

  const currentResult = scanResult || voiceResult;
  const currentError = scanError || voiceError;

  const thisMonth = new Date().toLocaleDateString('en-CA').slice(0, 7); // YYYY-MM
  const monthTotal = activityLog.filter((a) => a.date.startsWith(thisMonth)).reduce((sum, a) => sum + a.kg, 0);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
    >
      <Card className="bg-[#F3E8FF] border-3 border-black shadow-[4px_4px_0px_0px_#000000]">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg font-black text-slate-950 flex items-center gap-2">
            <Camera className="h-5 w-5 text-[#9333EA]" />
            AI Auto-Logger
          </CardTitle>
          <CardDescription>
            Snap a photo of a bill/receipt, or just tap the mic and tell us what you did.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2 space-y-4">
          {/* Self-contained micro-animations are now in globals.css */}

          <div className="grid grid-cols-2 gap-3">
            <div className="relative border-2 border-dashed border-black rounded-xl p-4 bg-white text-center hover:bg-slate-50 focus-within:ring-3 focus-within:ring-black transition-colors flex flex-col items-center justify-center overflow-hidden">
              <input 
                type="file" 
                accept="image/*"
                onChange={handleImageUpload}
                disabled={isBusy}
                aria-label="Upload image of bill or receipt"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
              />
              <UploadCloud className="h-6 w-6 text-slate-400 mb-1" />
              <span className="text-[10px] font-bold text-slate-700 uppercase tracking-widest">
                {isScanning ? 'Scanning...' : 'Upload Image'}
              </span>
              
              {/* Green laser scanning line */}
              {isScanning && (
                <div className="absolute inset-0 bg-emerald-500/5 pointer-events-none">
                  <div className="absolute top-0 left-0 w-full h-1.5 bg-[#00CC66] shadow-[0_0_8px_#00CC66] animate-sweep" />
                </div>
              )}
            </div>

            <button 
              type="button"
              disabled={isScanning || isAnalyzingVoice}
              onClick={isListening ? () => recognitionRef.current?.stop() : startVoiceLogging}
              aria-label={isListening ? 'Stop recording' : 'Log an action with your voice'}
              className={`relative overflow-hidden border-2 border-black rounded-xl p-4 text-center transition-all disabled:cursor-not-allowed flex flex-col items-center justify-center outline-none focus-visible:ring-3 focus-visible:ring-black ${isListening ? 'bg-[#FF5A60] text-white shadow-none translate-y-[2px]' : 'bg-[#FFD53D] hover:bg-[#FFE066] shadow-[2px_2px_0px_0px_#000000] text-slate-950 hover:translate-y-[-1px]'}`}
            >
              {isListening ? (
                <div className="flex flex-col items-center">
                  {/* Waveform bars */}
                  <div className="flex gap-1 items-center justify-center h-6 mb-1">
                    <div className="w-1 h-5 bg-white rounded-full wave-bar" style={{ animationDelay: '0.1s' }} />
                    <div className="w-1 h-5 bg-white rounded-full wave-bar" style={{ animationDelay: '0.3s' }} />
                    <div className="w-1 h-5 bg-white rounded-full wave-bar" style={{ animationDelay: '0.5s' }} />
                    <div className="w-1 h-5 bg-white rounded-full wave-bar" style={{ animationDelay: '0.2s' }} />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest">Tap to stop</span>
                </div>
              ) : (
                <>
                  <Mic className="h-6 w-6 mb-1 text-slate-950" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-950">{isAnalyzingVoice ? 'Analyzing...' : 'Voice Log'}</span>
                </>
              )}
            </button>
          </div>

          {isBusy && (
            <div className="flex items-center justify-between gap-3">
              <span role="status" className="text-xs font-bold text-slate-800">
                {isListening ? 'Listening. Tap the button when you are done.' : 'Estimating the footprint...'}
              </span>
              <Button variant="outline" size="sm" onClick={cancel}>Cancel</Button>
            </div>
          )}

          <AnimatePresence>
            {currentError && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="p-3 bg-red-100 border-2 border-red-500 rounded-xl text-red-700 text-xs font-bold overflow-hidden" 
                role="alert"
              >
                {currentError}
              </motion.div>
            )}

            {currentResult && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white border-2 border-black rounded-xl p-4 shadow-[2px_2px_0px_0px_#000000] space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-slate-500">Scan Complete</span>
                  <span className="text-[10px] font-black uppercase bg-[#00CC66] text-black px-2 py-0.5 rounded-full border border-black">
                    {Math.round(currentResult.confidence * 100)}% Match
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-950">{currentResult.category}</h3>
                  <p className="text-xs text-slate-700 font-semibold">{currentResult.extractedText}</p>
                </div>
                <div className="bg-[#FFEEDD] p-3 rounded-lg border-2 border-black flex items-center justify-between">
                  <span className="text-xs font-black text-slate-900 uppercase">Est. Footprint</span>
                  <span className="text-lg font-black text-red-700">+{currentResult.inferredCarbonImpact} kg</span>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => store.setVisionState(CLEAR_RESULTS)}>Discard</Button>
                  <Button size="sm" id="save-activity-btn" onClick={saveResult}>
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Save to log
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {activityLog.length > 0 && (
            <div className="bg-white border-2 border-black rounded-xl p-3 space-y-2">
              <div className="flex justify-between text-xs font-black text-slate-950">
                <h3>Logged this month</h3>
                <span id="activity-month-total">{Math.round(monthTotal * 10) / 10} kg CO₂</span>
              </div>
              <ul className="max-h-40 overflow-y-auto space-y-1.5">
                {activityLog.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-800">
                    <span className="min-w-0 truncate">{entry.date} · {entry.category}: {entry.description}</span>
                    <span className="flex items-center gap-2 shrink-0 font-black">
                      {entry.kg} kg
                      <button
                        type="button"
                        onClick={() => store.setActivityLog(activityLog.filter((a) => a.id !== entry.id))}
                        className="p-1 text-slate-500 hover:text-rose-600 rounded outline-none focus-visible:ring-2 focus-visible:ring-black"
                        aria-label={`Delete ${entry.category} entry from ${entry.date}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-[10px] font-semibold text-slate-600">
                Kept separate from your estimated footprint, which already covers typical monthly habits.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
