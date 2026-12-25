import { z } from 'zod';

// Schemas for everything the model returns. Model output is untrusted input.
const text = z.string().trim().min(1).max(2000);

export const profileSummarySchema = z.object({
  personaTitle: text,
  personaSummary: text,
  topOpportunity: text,
});

export const recommendationExplanationSchema = z.object({
  headline: text,
  explanation: text,
  whyItFits: text,
});

export const objectionHandlerSchema = z.object({
  fallbackAction: text,
  reason: text,
  nextBestStep: text,
});

export const shareCaptionSchema = z.object({
  caption: text,
  hashtags: z.array(z.string().max(100)).max(20),
});

export const weeklyReflectionSchema = z.object({
  summary: text,
  focusNextWeek: text,
  motivationLine: text,
});

export const carbonExtractionSchema = z.object({
  extractedText: text,
  inferredCarbonImpact: z.number().min(0).max(100_000), // kg CO2
  category: z.string().trim().min(1).max(60),
  confidence: z.number().min(0).max(1),
});

export type ProfileSummary = z.infer<typeof profileSummarySchema>;
export type RecommendationExplanation = z.infer<typeof recommendationExplanationSchema>;
export type ObjectionHandler = z.infer<typeof objectionHandlerSchema>;
export type ShareCaption = z.infer<typeof shareCaptionSchema>;
export type WeeklyReflection = z.infer<typeof weeklyReflectionSchema>;
export type CarbonExtraction = z.infer<typeof carbonExtractionSchema>;
