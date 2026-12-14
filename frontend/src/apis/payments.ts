import { apiPrivate } from './axios';

export type PlanCode = 'FREE' | 'PREMIUM';
export type SubscriptionStatus =
  | 'ACTIVE'
  | 'PAST_DUE'
  | 'CANCELED'
  | 'INCOMPLETE'
  | 'UNPAID';

export interface Plan {
  code: PlanCode;
  priceCents: number;
  currency: string;
  interval: 'month' | null;
  featureKeys: string[];
}

export interface Subscription {
  plan: PlanCode;
  status: SubscriptionStatus;
  isPremium: boolean;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export type PaymentPlatform = 'web' | 'mobile';

export const paymentsApi = {
  async getPlans(): Promise<Plan[]> {
    const response = await apiPrivate.get<Plan[]>('/payments/plans');
    return response.data;
  },

  async getSubscription(): Promise<Subscription> {
    const response = await apiPrivate.get<Subscription>('/payments/subscription');
    return response.data;
  },

  async createCheckout(platform: PaymentPlatform = 'web'): Promise<{ url: string }> {
    const response = await apiPrivate.post<{ url: string }>('/payments/checkout', {
      platform,
    });
    return response.data;
  },

  async createEmbeddedCheckout(): Promise<{
    sessionId: string;
    clientSecret: string;
  }> {
    const response = await apiPrivate.post<{
      sessionId: string;
      clientSecret: string;
    }>('/payments/checkout/embedded');
    return response.data;
  },

  async confirmCheckout(sessionId: string): Promise<Subscription> {
    const response = await apiPrivate.post<Subscription>('/payments/checkout/confirm', {
      sessionId,
    });
    return response.data;
  },

  async createBillingPortal(platform: PaymentPlatform = 'web'): Promise<{ url: string }> {
    const response = await apiPrivate.post<{ url: string }>('/payments/billing-portal', {
      platform,
    });
    return response.data;
  },
};
