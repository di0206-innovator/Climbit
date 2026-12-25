import { ApiError, type Part } from '@google/genai';
import type { ActionResult } from './action-result';
import { generateJson } from './gemini';
import { carbonExtractionSchema, type CarbonExtraction } from './validation/ai';

/** Below this the model is guessing, e.g. a photo that isn't a receipt. */
const MIN_CONFIDENCE = 0.2;

const RULES = `Extract the activity or purchase and estimate its carbon footprint in kg CO2.
- extractedText: a short description of what was found
- category: for example "Electricity", "Transport", "Diet" or "Shopping"
- confidence: from 0 to 1. Use 0 if there is nothing to estimate a footprint from.`;

/** Estimates the footprint of an activity described by text or an image. */
export async function extractCarbon(intro: string, input: string | Part): Promise<ActionResult<CarbonExtraction>> {
  try {
    const data = await generateJson(carbonExtractionSchema, [`${intro}\n${RULES}`, input]);
    return data.confidence < MIN_CONFIDENCE ? { ok: false, error: 'unreadable' } : { ok: true, data };
  } catch (error) {
    console.error('Carbon extraction error:', error);
    const busy = error instanceof ApiError && [429, 503, 504].includes(error.status);
    return { ok: false, error: busy ? 'busy' : 'failed' };
  }
}
