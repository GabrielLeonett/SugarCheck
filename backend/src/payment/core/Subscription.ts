import type { PlanCode } from './Plan';

export const SUBSCRIPTION_STATUSES = [
  'ACTIVE',
  'PAST_DUE',
  'CANCELED',
  'INCOMPLETE',
  'UNPAID',
] as const;

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export interface SubscriptionPlain {
  plan: PlanCode;
  status: SubscriptionStatus;
  isPremium: boolean;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
}

export class Subscription {
  constructor(
    public readonly userId: string,
    public plan: PlanCode,
    public status: SubscriptionStatus,
    public stripeCustomerId: string | null = null,
    public stripeSubscriptionId: string | null = null,
    public currentPeriodEnd: Date | null = null,
    public cancelAtPeriodEnd: boolean = false,
  ) {}

  static free(userId: string): Subscription {
    return new Subscription(userId, 'FREE', 'ACTIVE');
  }

  get isPremium(): boolean {
    return (
      this.plan === 'PREMIUM' &&
      (this.status === 'ACTIVE' || this.status === 'PAST_DUE')
    );
  }

  toPlain(): SubscriptionPlain {
    return {
      plan: this.plan,
      status: this.status,
      isPremium: this.isPremium,
      currentPeriodEnd: this.currentPeriodEnd,
      cancelAtPeriodEnd: this.cancelAtPeriodEnd,
    };
  }
}
