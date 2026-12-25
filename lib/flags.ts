const FLAG_DEFAULTS = {
  aiCoach: false,
  billScan: true,
  shareCard: true,
} as const;

export type FeatureFlag = keyof typeof FLAG_DEFAULTS;

const ENV_MAP: Record<FeatureFlag, string | undefined> = {
  aiCoach: process.env.NEXT_PUBLIC_FLAG_AI_COACH,
  billScan: process.env.NEXT_PUBLIC_FLAG_BILL_SCAN,
  shareCard: process.env.NEXT_PUBLIC_FLAG_SHARE_CARD,
};

export function isFlagEnabled(flag: FeatureFlag): boolean {
  const raw = ENV_MAP[flag];
  if (raw === undefined || raw === "") return FLAG_DEFAULTS[flag];
  return raw === "1" || raw.toLowerCase() === "true";
}
