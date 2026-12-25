<div align="center">

# Climbit: The AI Climate Decision Engine

**Stop calculating guilt. Start executing high-ROI climate actions.**

[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Gemini](https://img.shields.io/badge/Google-Gemini_3.5_Flash--Lite-4285F4?logo=google&logoColor=white)](https://ai.google.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_RLS-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Clerk](https://img.shields.io/badge/Auth-Clerk-6C47FF?logo=clerk&logoColor=white)](https://clerk.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

![Climbit Dashboard](./public/dashboard.png)

</div>

---

Climbit is an enterprise-grade, AI-assisted climate decision engine.

Instead of simply calculating a user's carbon footprint and throwing an intimidating number at them, Climbit identifies the highest-impact lifestyle decisions, ranks them using a **deterministic ROI model**, and guides users toward the single most effective next action they can realistically take.

> **The goal is not awareness alone. The goal is action.**

---

## 📊 At a Glance

| Metric | Result |
| :--- | :--- |
| **Leaderboard Climb** | Rank **28,897 → 449** (Top 500 in a 12-hour sprint) |
| **Accessibility** | **0 Axe violations** on every page with the default rules (Clerk's own development popup is excluded) |
| **Automated Tests** | Vitest unit tests and Playwright browser tests (user flows + Axe) |
| **Lint & Type Safety** | **0 ESLint warnings**, Zod-validated input and AI output |

---

## 🏆 The Soul of the Project (Rank 28,897 ➡️ 449)

This application was built under a grueling 12-hour sprint constraint. We started at a leaderboard rank of **28,897** and pushed the project into the **top 500 (Rank 449)** by refusing to settle for "hackathon quality."

We deliberately chose the hard path—not a brittle wrapper around an AI API, but a production-ready foundation:

- **Token-Bucket Rate Limiter** on Server Actions: 30 requests per user per minute, shared across instances through Redis when configured.
- **Stable Chart Layout:** charts load in fixed-size containers, so they don't shift the page.
- **Vitest & Playwright E2E Suites** validating Zod schemas, carbon math, Server Actions, data sync, and accessibility via `@axe-core/playwright`.
- **Visible Sync Errors:** the dashboard says so when it can't sync, or when another device changed the profile first.

---

## 🧠 Why We Built Climbit

Most carbon footprint tools stop at a basic question:
> *"How much carbon do I emit?"*

Climbit answers the critical follow-up:
> *"What should I actually do about it right now?"*

Awareness alone rarely changes behavior. Large, abstract numbers followed by overwhelming checklists cause decision fatigue. By combining **deterministic carbon modeling** with **AI-powered personalization**, Climbit shifts from *tracking* to *decision intelligence*—suggesting practical actions that fit each user's real lifestyle, budget, and willingness to change.

---

## 🏛️ AI Architecture & Orchestration

Climbit enforces a strict separation of concerns: **AI assists, deterministic logic decides.**

Large Language Models hallucinate math. So we refused to let the LLM calculate footprints. Strict TypeScript algorithms handle all emissions and ROI math, while Gemini serves strictly as a semantic interpretation, multimodal extraction, and wording layer. The one estimate it makes, for an activity you photograph or describe, is labelled and kept out of your footprint total.

```mermaid
flowchart TD
    A["User Inputs (Onboarding)"] --> B["Carbon Engine (Deterministic TypeScript)"]
    B --> C["ROI Ranking Engine (Weighted Math)"]
    B --> H["Climbit Dashboard (Next.js App Router)"]
    C --> H
    C --> G["Gemini (Server Actions, replies validated with Zod)"]
    R["Receipt photos & voice transcripts"] --> G
    G -->|"Persona wording, explanations, captions, activity estimates"| H
```

Every AI request flows through **Next.js Server Actions**. API keys never touch the client, and every payload is strictly parsed and validated against Zod schemas before reaching React state.

---

## 🤖 Why Gemini?

We chose Google Gemini (`gemini-3.5-flash-lite`) for four concrete architectural reasons:

1. **Strict JSON Generation:** `responseMimeType: 'application/json'` returns JSON, which is then validated against Zod schemas. Invalid replies fall back to built-in text.
2. **Multimodal Vision:** Users snap a photo of a receipt or utility bill; Gemini extracts the context instantly.
3. **Voice Context Processing:** Turns messy audio transcripts into structured carbon categories using fast semantic intent detection.
4. **Speed:** Flash is fast enough to fill in wording after the dashboard has loaded. Nothing waits for it: results appear immediately with built-in text.

---

## 📊 Calculation Formulas & Rules

To guarantee scientific consistency and prevent AI hallucinations, all math is hardcoded in the deterministic engine ([lib/carbon.ts](./lib/carbon.ts)).

### 1. Monthly Carbon Footprint Profile (kg CO₂ / month)
$$\text{Total Footprint} = \text{Commute} + \text{Diet} + \text{Home Electricity} + \text{AC} + \text{Deliveries} + \text{Travel}$$

### 2. Action ROI Ranking (0–100)
Actions that don't fit the user's answers are left out, and savings are capped at what the user emits in that category. The rest are ranked by a weighted formula:
$$\text{ROI} = \left( \text{CarbonScore} \times 0.45 + \text{EffortScore} \times 0.25 + \text{CostScore} \times 0.20 + \text{RelevanceScore} \times 0.10 \right) \times \text{Confidence} \times 10$$

---

## 🚀 Key Features

- **AI Auto-Logger (Vision & Voice):** Frictionless logging powered by Gemini multimodal input.
- **Predictive "Path to Net Zero" Modeling:** 5-year projection chart comparing no change, your selected actions, and a net-zero path.
- **Alternatives:** if the top action isn't practical, "I can't do this" suggests another from your ranked list.
- **Holographic Trading Cards:** Exportable Neo-Brutalist "Climate Persona" cards with CSS/Canvas holographic shine effects.
- **Installable Accessible PWA:** Offline-capable Progressive Web App with semantic ARIA labels, and full keyboard navigation.

---

## 🧰 Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router), React 19, TypeScript 5 |
| **Styling & Motion** | Tailwind CSS, Framer Motion, Lucide Icons |
| **Data Visualization** | Recharts 3 |
| **State & Validation** | Zustand 5, Zod 4 |
| **AI & Multimodal** | Google Generative AI (`gemini-3.5-flash-lite`) |
| **Auth & Database** | Clerk Auth, Supabase (PostgreSQL + RLS) |
| **Testing & Quality** | Vitest, Playwright, `@axe-core/playwright`, ESLint |

---

## 📁 Project Structure

```text
Climbit/
├── app/                  # Next.js App Router
│   ├── actions/          # Server Actions (AI text, vision, voice)
│   ├── onboarding/       # 8 questions and a review screen
│   ├── dashboard/        # Results, simulator, history, AI logger
│   ├── insights/         # Methodology
│   └── share/            # Shareable card
├── components/           # React UI components
├── data/                 # Action catalog
├── lib/
│   ├── carbon.ts         # Deterministic math & ROI engine
│   ├── projection.ts     # 5-year projection
│   ├── history.ts        # Monthly history
│   ├── gemini.ts         # Gemini client, prompts & fallbacks
│   ├── extraction.ts     # Footprint estimates from photos & speech
│   ├── action-result.ts  # Sign-in and rate-limit checks for actions
│   ├── rate-limit.ts     # Token-bucket rate limiter (Redis or in-memory)
│   ├── auth.ts           # Current user (Clerk)
│   ├── supabase.ts       # Loading & saving profiles
│   ├── session.ts        # Per-user local data on shared devices
│   ├── store.ts          # Zustand store
│   ├── csp.ts            # Content Security Policy
│   ├── env.ts            # Environment validation
│   ├── image.ts          # Photo downscaling
│   ├── share.ts          # Captions & text wrapping
│   └── validation/       # Zod schemas
├── middleware.ts         # Clerk session & CSP nonce
├── tests/                # Vitest unit tests & Playwright browser tests
├── types/                # Shared TypeScript definitions
└── supabase_schema.sql   # Relational database schema & RLS policies
```

---

## 🔒 Security & Engineering Standards

- **Zero Secrets Committed:** All `.env` files are gitignored; [lib/env.ts](./lib/env.ts) validates required variables with Zod. Missing keys fail a Vercel production deployment and warn elsewhere.
- **Nonce-Based Content Security Policy:** only scripts issued by the server for that response can run.
- **Server-Side AI Inference:** `GEMINI_API_KEY` never leaves the server boundary.
- **Strict Type & Lint Hygiene:** 0 ESLint warnings and strict TypeScript across core data paths.
- **Accessibility First:** `radiogroup` ARIA roles, a focus-trapped dialog, reduced-motion support, and high-contrast color tokens verified with Axe.

---

## 🛠️ Local Setup & Commands

### 1. Clone & Install
```bash
git clone https://github.com/di0206-innovator/Climbit.git
cd Climbit
npm install
```

### 2. Configure Environment Variables
Create `.env.local` and populate your keys:
```env
GEMINI_API_KEY=your-gemini-api-key-here
# Optional: override the default model
# GEMINI_MODEL=gemini-3.5-flash-lite
# Optional: public URL used in link previews
# NEXT_PUBLIC_SITE_URL=https://climbit.vercel.app
# Optional: Upstash Redis, to share rate limits across server instances
# UPSTASH_REDIS_REST_URL=
# UPSTASH_REDIS_REST_TOKEN=
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_key
CLERK_SECRET_KEY=your_clerk_secret
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 3. Set Up the Database
Run [supabase_schema.sql](./supabase_schema.sql) in the Supabase SQL Editor. It is safe to re-run, and existing deployments must re-run it to get new columns. Then connect Clerk to Supabase with Clerk's [Supabase integration](https://clerk.com/docs/integrations/databases/supabase). An existing JWT template named `supabase` also works if it includes the claim `"role": "authenticated"`.

### 4. Run Development Server
```bash
npm run dev
```

### 5. Verify Build, Lint & Tests
```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e        # against the development server
npm run test:e2e:prod   # against the production build
npm run build
```

---

## 📄 License

Distributed under the MIT License. See [LICENSE](./LICENSE) for details.
