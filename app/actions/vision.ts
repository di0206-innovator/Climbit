'use server';

import { z } from 'zod';
import { checkCaller, type ActionResult } from '../../lib/action-result';
import { extractCarbon } from '../../lib/extraction';
import type { CarbonExtraction } from '../../lib/validation/ai';

// ~3 MB of base64, below the 4 MB server action limit in next.config.ts
const imageSchema = z.base64().min(1).max(3 * 1024 * 1024);
const mimeTypeSchema = z.enum(['image/jpeg', 'image/png', 'image/webp']);

export async function extractCarbonFromImage(base64Image: string, mimeType: string): Promise<ActionResult<CarbonExtraction>> {
  const denied = await checkCaller();
  if (denied) return { ok: false, error: denied };

  const image = imageSchema.safeParse(base64Image);
  const type = mimeTypeSchema.safeParse(mimeType);
  if (!image.success || !type.success) return { ok: false, error: 'unreadable' };

  return extractCarbon(
    'This image may be a utility bill, fuel or grocery receipt, or transit ticket. Read the usage from it, such as kWh, litres of fuel, distance or weight of meat.',
    { inlineData: { data: image.data, mimeType: type.data } },
  );
}
