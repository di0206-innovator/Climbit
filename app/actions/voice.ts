'use server';

import { z } from 'zod';
import { checkCaller, type ActionResult } from '../../lib/action-result';
import { extractCarbon } from '../../lib/extraction';
import { userData } from '../../lib/gemini';
import type { CarbonExtraction } from '../../lib/validation/ai';

const transcriptSchema = z.string().trim().min(1).max(500);

export async function extractCarbonFromVoice(transcript: string): Promise<ActionResult<CarbonExtraction>> {
  const denied = await checkCaller();
  if (denied) return { ok: false, error: denied };

  const parsed = transcriptSchema.safeParse(transcript);
  if (!parsed.success) return { ok: false, error: 'unreadable' };

  return extractCarbon(
    'This is a speech transcript of something the user did, such as "I drove 20 miles" or "I ate a burger".',
    userData(parsed.data),
  );
}
