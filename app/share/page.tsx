'use client';

import React, { Suspense, useRef, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import Link from 'next/link';
import { Leaf, Download, Copy, Check, ArrowLeft, Share2 } from 'lucide-react';
import Button from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { getShareCaptionAction } from '../actions/ai';
import type { ShareCaption } from '../../lib/validation/ai';
import { buildFallbackCaption, wrapText } from '../../lib/share';
import { ANSWERS_KEY } from '../../lib/session';
import { onboardingSchema } from '../../lib/validation/schemas';

const SITE_HOST = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://climbit.vercel.app').host;

function ShareCardContent() {
  const { isSignedIn } = useAuth();
  const searchParams = useSearchParams();
  const cardRef = useRef<HTMLDivElement>(null);
  
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  
  const [shareData, setShareData] = useState<ShareCaption | null>(null);

  // Anyone can edit the URL, so keep only values the card can show
  const text = (name: string, fallback: string) => searchParams.get(name)?.trim().slice(0, 120) || fallback;
  const persona = text('persona', 'Eco-Conscious Voyager');
  const topAction = text('topAction', 'Optimise daily habits');
  const badge = text('badge', 'Eco-Runner');
  const savings = Math.min(100_000, Math.max(0, Math.round(Number(searchParams.get('savings')) || 0)));
  const savingsText = savings > 0 ? `-${savings} kg CO₂ / month` : null;
  const gradeParam = searchParams.get('grade') ?? '';
  const grade = /^(A\+|[A-DF])$/.test(gradeParam) ? gradeParam : 'B';
  const gradeColorParam = searchParams.get('gradeColor') ?? '';
  const gradeColor = /^#[0-9a-f]{6}$/i.test(gradeColorParam) ? gradeColorParam : '#FFD53D';

  const [activeTheme, setActiveTheme] = useState<'forest' | 'sunset' | 'cyber'>('forest');

  const THEMES = {
    forest: { bg: '#FFFDF5', textAccent: '#047857', canvasBg: '#FAF6EE' },
    sunset: { bg: '#FFF5F0', textAccent: '#C2410C', canvasBg: '#FCF3EE' },
    cyber: { bg: '#FAF5FF', textAccent: '#7E22CE', canvasBg: '#F7EEFC' },
  };

  const currentTheme = THEMES[activeTheme];

  // The built-in caption is usable straight away; the AI caption replaces it if it arrives
  useEffect(() => {
    let active = true;
    setShareData(null);
    if (!isSignedIn) return;
    try {
      const validation = onboardingSchema.safeParse(JSON.parse(localStorage.getItem(ANSWERS_KEY) ?? 'null'));
      if (validation.success) {
        getShareCaptionAction(validation.data, persona, topAction)
          .then((caption) => active && setShareData(caption))
          .catch((err) => console.error('AI caption failed, using the default:', err));
      }
    } catch (err) {
      console.error('Failed to parse answers for share caption', err);
    }
    return () => {
      active = false;
    };
  }, [isSignedIn, persona, topAction]);

  const caption = shareData ?? buildFallbackCaption(persona, topAction);
  const displayCaption = `${caption.caption}\n\n${caption.hashtags.join(' ')}`;

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(displayCaption);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy caption', err);
    }
  };

  const downloadPng = () => {
    setDownloading(true);
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630; // standard LinkedIn OG ratio (1.91:1)
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      setDownloading(false);
      return;
    }

    // Canvas can't resolve CSS variables, so use the computed font family
    const fontFamily = getComputedStyle(document.body).fontFamily;
    const setFont = (weight: number, size: number) => {
      ctx.font = `${weight} ${size}px ${fontFamily}`;
    };
    const measure = (value: string) => ctx.measureText(value).width;

    // 1. Draw beautiful cream background
    ctx.fillStyle = currentTheme.canvasBg;
    ctx.fillRect(0, 0, 1200, 630);

    // 2. Draw subtle dots grid pattern
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    for (let x = 12; x < 1200; x += 24) {
      for (let y = 12; y < 630; y += 24) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Draw solid black shadow card frame offset
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.roundRect(100 + 8, 80 + 8, 1000, 470, 24);
    ctx.fill();

    // Draw card body
    ctx.fillStyle = currentTheme.bg;
    ctx.beginPath();
    ctx.roundRect(100, 80, 1000, 470, 24);
    ctx.fill();

    // Holographic shine, drawn before the text so it stays readable
    const gradient = ctx.createLinearGradient(100, 80, 1100, 550);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
    gradient.addColorStop(0.4, 'rgba(255, 255, 255, 0)');
    gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.8)');
    gradient.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.roundRect(100, 80, 1000, 470, 24);
    ctx.fill();

    // Draw card border
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(100, 80, 1000, 470, 24);
    ctx.stroke();

    // 4. Logo mark & Name
    ctx.fillStyle = '#00CC66';
    ctx.beginPath();
    ctx.arc(170, 150, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(170, 150, 20, 0, Math.PI * 2);
    ctx.stroke();
    
    ctx.fillStyle = '#000000';
    setFont(900, 32);
    ctx.fillText('Climbit', 210, 160);

    // Brand subtitle
    ctx.fillStyle = '#4b5563'; // gray-600
    setFont(800, 14);
    ctx.fillText('DECISION ENGINE', 350, 157);

    // 5. Draw Badge tag
    ctx.fillStyle = '#FFD53D';
    ctx.beginPath();
    ctx.roundRect(850, 125, 170, 38, 19);
    ctx.fill();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(850, 125, 170, 38, 19);
    ctx.stroke();
    
    ctx.fillStyle = '#000000';
    setFont(900, 13);
    ctx.textAlign = 'center';
    ctx.fillText(wrapText(badge.toUpperCase(), 150, 1, measure)[0] ?? '', 935, 149);
    ctx.textAlign = 'left'; // reset

    // 6. Draw Persona
    ctx.fillStyle = '#4b5563'; // gray-600
    setFont(800, 16);
    ctx.fillText('MY CLIMATE PERSONA', 170, 240);

    ctx.fillStyle = '#000000';
    // Keep clear of the grade stamp on the right; long personas use smaller type on two lines
    setFont(900, 48);
    const personaIsLong = measure(persona) > 610;
    if (personaIsLong) setFont(900, 34);
    wrapText(persona, 610, 2, measure).forEach((line, i) => {
      ctx.fillText(line, 170, (personaIsLong ? 280 : 295) + i * 40);
    });

      // 7. Draw Top Action
    ctx.fillStyle = '#4b5563'; // gray-600
    setFont(800, 16);
    ctx.fillText('MY BEST NEXT ACTION', 170, 370);

    ctx.fillStyle = currentTheme.textAccent;
    setFont(900, 30);
    const [actionLine = ''] = wrapText(topAction, 860, 1, measure);
    ctx.fillText(actionLine, 170, 420);

    // 8. Draw Savings
    if (savingsText) {
      ctx.fillStyle = '#4b5563'; // gray-600
      setFont(800, 16);
      const impactLabel = 'ESTIMATED IMPACT REDUCTION';
      ctx.fillText(impactLabel, 170, 485);
      const savingsX = 170 + measure(impactLabel) + 20;

      ctx.fillStyle = '#000000';
      setFont(900, 24);
      ctx.fillText(savingsText, savingsX, 485);
    }

    // Draw Carbon Grade stamp on canvas
    ctx.save();
    ctx.translate(900, 320);
    ctx.rotate(6 * Math.PI / 180);
    ctx.fillStyle = gradeColor;
    ctx.beginPath();
    ctx.roundRect(-80, -35, 160, 70, 12);
    ctx.fill();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-80, -35, 160, 70, 12);
    ctx.stroke();

    ctx.fillStyle = '#000000';
    setFont(900, 22);
    ctx.textAlign = 'center';
    ctx.fillText('GRADE', 0, -5);
    setFont(900, 26);
    ctx.fillText(grade, 0, 22);
    ctx.restore();

    // URL tag at bottom right
    ctx.fillStyle = '#000000';
    setFont(900, 16);
    ctx.fillText(SITE_HOST, 850, 500);

    // Save/trigger download
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `climbit-${persona.toLowerCase().replace(/\s+/g, '-')}.png`;
    link.href = dataUrl;
    link.click();
    
    setDownloading(false);
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 mt-8 flex flex-col md:flex-row gap-8 items-start">
      
      {/* LEFT: Visual Card Preview */}
      <div className="flex-1 w-full space-y-4">
        <div className="text-sm font-black text-slate-800">
          Visual Preview (Optimised for LinkedIn screenshotting)
        </div>
        
        {/* Shareable Card Box */}
        <div 
          ref={cardRef}
          role="img"
          aria-label="Preview of your Shareable Climate Persona Trading Card"
          className="w-full aspect-[1.91/1] rounded-3xl p-8 relative flex flex-col justify-between overflow-hidden border-3 border-black shadow-[6px_6px_0px_0px_#000000]"
          style={{ 
            contentVisibility: 'auto',
            backgroundColor: currentTheme.bg
          }}
          id="share-card-container"
        >
          {/* Subtle dot pattern inside card */}
          <div className="absolute inset-0 bg-[radial-gradient(rgba(0,0,0,0.06)_1px,transparent_1px)] bg-[size:16px_16px] pointer-events-none" />
          
          {/* CSS Holographic shine */}
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/40 to-transparent translate-x-[-100%] hover:translate-x-[100%] transition-transform duration-1000 pointer-events-none" />
          
          <div className="flex justify-between items-center relative z-10">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-[#00CC66] border-2 border-black flex items-center justify-center shadow-[1.5px_1.5px_0px_0px_#000000]">
                  <Leaf className="h-4 w-4 text-slate-950 stroke-[2.5]" />
                </div>
                <span className="text-base font-black text-slate-950 tracking-tight">
                  Climbit
                </span>
              </div>
              
              <div className="flex items-center gap-2">
                {/* Carbon Grade Stamp Badge */}
                <div 
                  className="border-2 border-black font-black uppercase text-center px-2.5 py-0.5 rotate-[6deg] shadow-[1.5px_1.5px_0px_0px_#000000] text-[10px]"
                  style={{ backgroundColor: gradeColor }}
                >
                  Grade {grade}
                </div>
                <span className="px-3.5 py-1 rounded-full bg-[#FFD53D] text-slate-950 border-2 border-black text-[9px] font-black uppercase tracking-widest shadow-[1.5px_1.5px_0px_0px_#000000]">
                  {badge}
                </span>
              </div>
          </div>

          <div className="space-y-4 relative z-10 my-auto">
            <div>
              <span className="text-[10px] text-slate-600 font-black tracking-wider uppercase block">
                My Climate Persona
              </span>
              <h2 className="text-2xl md:text-3xl font-black text-slate-950 tracking-tight mt-0.5">
                {persona}
              </h2>
            </div>

            <div>
              <span className="text-[10px] text-slate-600 font-black tracking-wider uppercase block">
                My Best Next Action
              </span>
              <h3 className="text-lg md:text-xl font-black tracking-tight mt-0.5" style={{ color: currentTheme.textAccent }}>
                {topAction}
              </h3>
            </div>
          </div>

          <div className="flex justify-between items-center relative z-10 border-t-2 border-black pt-4">
            <div>
              {savingsText && (
                <>
                  <span className="text-[9px] text-slate-500 font-black block uppercase">Est. Reduction</span>
                  <span className="text-xs font-black text-slate-800">{savingsText}</span>
                </>
              )}
            </div>
            <span className="text-[10px] font-black text-slate-950">{SITE_HOST}</span>
          </div>
        </div>

        {/* Action button */}
        <Button 
          variant="secondary" 
          onClick={downloadPng} 
          disabled={downloading}
          className="w-full flex items-center justify-center gap-2"
          id="download-png-btn"
        >
          <Download className="h-4 w-4" />
          {downloading ? 'Generating PNG...' : 'Download Card Image (PNG)'}
        </Button>
      </div>
 
      {/* RIGHT: Captions, Themes & Links */}
      <div className="w-full md:w-80 space-y-6">
        {/* Custom Theme Selector */}
        <Card id="theme-selector-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-black text-slate-950">
              Customize Visual Card
            </CardTitle>
            <CardDescription>
              Select a color theme for your downloadable card.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <button 
              onClick={() => setActiveTheme('forest')}
              className={`flex-1 py-1.5 px-2 border-2 border-black rounded-lg text-[10px] font-black uppercase transition-all shadow-[1.5px_1.5px_0px_0px_#000000] active:translate-y-px ${activeTheme === 'forest' ? 'bg-[#00CC66] text-black font-extrabold shadow-none translate-y-px' : 'bg-white hover:bg-slate-50'}`}
            >
              Forest
            </button>
            <button 
              onClick={() => setActiveTheme('sunset')}
              className={`flex-1 py-1.5 px-2 border-2 border-black rounded-lg text-[10px] font-black uppercase transition-all shadow-[1.5px_1.5px_0px_0px_#000000] active:translate-y-px ${activeTheme === 'sunset' ? 'bg-[#FF7E40] text-black font-extrabold shadow-none translate-y-px' : 'bg-white hover:bg-slate-50'}`}
            >
              Sunset
            </button>
            <button 
              onClick={() => setActiveTheme('cyber')}
              className={`flex-1 py-1.5 px-2 border-2 border-black rounded-lg text-[10px] font-black uppercase transition-all shadow-[1.5px_1.5px_0px_0px_#000000] active:translate-y-px ${activeTheme === 'cyber' ? 'bg-[#B288FF] text-black font-extrabold shadow-none translate-y-px' : 'bg-white hover:bg-slate-50'}`}
            >
              Cyber
            </button>
          </CardContent>
        </Card>

        <Card id="share-info-card">
          <CardHeader>
            <CardTitle className="text-base font-black text-slate-950 flex items-center gap-2">
              <Share2 className="h-4.5 w-4.5 text-[#00CC66]" />
              Share on LinkedIn
            </CardTitle>
            <CardDescription>
              Upload the downloaded image and paste this caption to share your commitment.
            </CardDescription>
          </CardHeader>
          
          <CardContent className="space-y-4">
            {/* Caption Text Box */}
            <div className="relative">
              <textarea
                readOnly
                aria-label="LinkedIn caption"
                value={displayCaption}
                className="w-full h-40 bg-white border-2 border-black rounded-xl p-3.5 text-xs text-slate-900 font-mono resize-none outline-none focus-visible:ring-3 focus-visible:ring-black"
                id="share-caption-textarea"
              />
              <button
                onClick={copyCaption}
                className="absolute top-2.5 right-2.5 p-2 rounded-lg bg-white border-2 border-black hover:bg-slate-50 text-slate-900 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-black"
                title="Copy caption"
                aria-label="Copy LinkedIn caption to clipboard"
                id="copy-caption-btn"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
            
            <p className="text-[11px] text-slate-600 font-bold leading-normal">
              Sharing raises awareness and encourages colleagues to benchmark their carbon footprint.
            </p>
          </CardContent>
        </Card>

        {/* Back navigation */}
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-xs font-black text-slate-700 hover:text-emerald-700 transition-colors focus-visible:ring-3 focus-visible:ring-black rounded-lg p-1 outline-none">
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}

export default function SharePage() {
  return (
    <div className="flex flex-col min-h-screen neo-grid text-slate-950 pb-20">
      <main className="flex-1 flex flex-col justify-center py-8">
        <div className="max-w-4xl mx-auto w-full px-4 mb-4">
          <h1 className="text-3xl font-black text-slate-950 tracking-tight">Your Shareable Impact Card</h1>
          <p className="text-slate-700 text-sm font-semibold mt-1">Export your results and inspire others to take high-ROI climate action.</p>
        </div>

        <Suspense fallback={
          <div className="w-full max-w-4xl mx-auto px-4 mt-8 flex justify-center text-slate-700 font-bold">
            <span>Loading card data...</span>
          </div>
        }>
          <ShareCardContent />
        </Suspense>
      </main>
    </div>
  );
}
