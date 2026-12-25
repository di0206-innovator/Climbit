import { z } from 'zod';

export const onboardingSchema = z.object({
  role: z.enum(['student', 'professional', 'other']),
  livingStyle: z.enum(['hostel', 'family_home', 'independent']),
  commuteMode: z.enum(['walk_cycle', 'public_transit', 'personal_vehicle', 'cab']),
  dietPattern: z.enum(['vegan', 'vegetarian', 'flexitarian', 'meat_heavy']),
  deliveryFrequency: z.enum(['rarely', 'weekly', 'multiple_times_weekly', 'daily']),
  travelFrequency: z.enum(['rarely', 'occasionally', 'frequently']),
  acUsageProxy: z.enum(['none', 'low', 'medium', 'high']),
  electricityUsageProxy: z.enum(['low', 'medium', 'high']),
});

const historyEntrySchema = z.object({
  id: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}$/),
  monthlyTotal: z.number().min(0),
  answers: onboardingSchema,
});

const activityLogEntrySchema = z.object({
  id: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.string(),
  description: z.string(),
  kg: z.number().min(0),
});

function parseList<T>(schema: z.ZodType<T>, value: unknown): T[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const result = schema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

/** Reads the lists stored in a cloud profile, dropping entries that are malformed. */
export function parseProfileLists(profile: Record<string, unknown>) {
  return {
    selectedActions: parseList(z.string(), profile.selected_actions),
    completedMilestones: parseList(z.number().int().min(1).max(4), profile.completed_milestones),
    history: parseList(historyEntrySchema, profile.history_json),
    activityLog: parseList(activityLogEntrySchema, profile.activity_log_json),
  };
}
