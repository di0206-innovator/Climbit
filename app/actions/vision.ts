// app/actions/vision.ts
'use server';

import { z } from 'zod';
import { getUserId } from '../../lib/auth';
import { checkRateLimit } from '../../lib/rate-limit';
import { generateJson } from '../../lib/gemini';
import { carbonExtractionSchema, type CarbonExtraction } from '../../lib/validation/ai';

export async function extractCarbonFromImage(base64Image: string, mimeType: string): Promise<CarbonExtraction> {
  const userId = await getUserId();
  if (!userId) throw new Error('Unauthorized');
  if (!(await checkRateLimit(userId))) throw new Error('Rate limit exceeded');

  // Input validation — enforce max payload size (~3MB base64, below the 4 MB action limit) to prevent abuse
  const MAX_BASE64_LENGTH = 3 * 1024 * 1024;
  const base64Validation = z.string().min(1).max(MAX_BASE64_LENGTH).safeParse(base64Image);
  const mimeTypeValidation = z.string().regex(/^image\/(png|jpeg|jpg|webp|gif)$/).safeParse(mimeType);
  if (!base64Validation.success || !mimeTypeValidation.success) {
    throw new Error('Invalid image data or format.');
  }

  const prompt = `
You are an expert AI assistant for a climate footprint calculator.
Analyze this image (which could be a utility bill, a gas station receipt, a grocery receipt, or a transit ticket).
Extract the relevant usage data (e.g., kWh of electricity, gallons/liters of fuel, flight distance, or meat weight).
Calculate a rough estimate of the carbon footprint associated with this purchase/bill in kg CO2.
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
      prompt,
      {
        inlineData: {
          data: base64Image,
          mimeType: mimeType
        }
      }
    ]);
  } catch (error) {
    console.error('Vision extraction error:', error);
    throw new Error('Failed to analyze the image.');
  }
}
