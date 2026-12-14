export const PLAN_CODES = ['FREE', 'PREMIUM'] as const;

export type PlanCode = (typeof PLAN_CODES)[number];

export interface PlanDefinition {
  code: PlanCode;
  priceCents: number;
  currency: string;
  interval: 'month' | null;
  /** Característica destacada que la interfaz traduce con su propio i18n. */
  featureKeys: string[];
}

export const PLANS: Record<PlanCode, PlanDefinition> = {
  FREE: {
    code: 'FREE',
    priceCents: 0,
    currency: 'USD',
    interval: null,
    featureKeys: [
      'basicTracking',
      'glucoseHistory',
      'warriorPath',
      'oneEmergencyContact',
    ],
  },
  PREMIUM: {
    code: 'PREMIUM',
    priceCents: 200,
    currency: 'USD',
    interval: 'month',
    featureKeys: [
      'everythingFree',
      'unlimitedOraculo',
      'medicalExport',
      'unlimitedReminders',
      'prioritySupport',
    ],
  },
};

export function getPlan(code: PlanCode): PlanDefinition {
  return PLANS[code];
}
