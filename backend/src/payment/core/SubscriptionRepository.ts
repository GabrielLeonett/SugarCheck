import type { Subscription } from './Subscription';

export interface SubscriptionRepository {
  findByUserId(userId: string): Promise<Subscription | null>;
  findByStripeCustomerId(customerId: string): Promise<Subscription | null>;
  findByStripeSubscriptionId(subscriptionId: string): Promise<Subscription | null>;
  save(subscription: Subscription): Promise<Subscription>;
}
