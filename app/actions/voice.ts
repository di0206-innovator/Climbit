// app/actions/voice.ts
'use server';

import { z } from 'zod';
import { getUserId } from '../../lib/auth';
import { checkRateLimit } from '../../lib/rate-limit';
import { generateJson, userData } from '../../lib/gemini';
import { carbonExtractionSchema, type CarbonExtraction } from '../../lib/validation/ai';

export async function extractCarbonFromVoice(transcript: string): Promise<CarbonExtraction> {
  const userId = await getUserId();
  if (!userId) throw new Error('Unauthorized');
  if (!(await checkRateLimit(userId))) throw new Error('Rate limit exceeded');

  // Input validation — enforce max length to prevent abuse
  const transcriptValidation = z.string().min(1).max(500).safeParse(transcript);
  if (!transcriptValidation.success) {
    throw new Error('Invalid voice transcript input.');
  }

  const systemPrompt = `
You are an expert AI assistant for a climate footprint calculator.
Analyze the user's speech transcript provided below.
Extract the relevant action or consumption data (e.g., "I drove 20 miles", "I ate a burger").
Calculate a rough estimate of the carbon footprint associated with this action in kg CO2.
Also identify the category (e.g., "Electricity", "Transport", "Diet", "Shopping").

Output MUST be a valid JSON object matching this schema exactly:
{
  "extractedText": "string",
  "inferredCarbonImpact": number,
  "category": "string",
  "confidence": number between 0 and 1
}
  `;

  try {
    return await generateJson(carbonExtractionSchema, [
      systemPrompt,
      `User transcript: ${userData(transcriptValidation.data)}`
    ]);
  } catch (error) {
    console.error('Voice extraction error:', error);
    throw new Error('Failed to analyze the voice transcript.');
  }
}
